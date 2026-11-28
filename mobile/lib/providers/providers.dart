import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/app_config.dart';
import '../models/models.dart';
import '../services/api_service.dart';
import '../services/token_storage.dart';

// ─── Storage & Base URL Configuration ────────────────────────────────────────

final tokenStorageProvider = Provider<TokenStorage>((ref) => SecureTokenStorage());

class BaseUrlNotifier extends StateNotifier<String> {
  final SharedPreferences? _prefs;

  BaseUrlNotifier(this._prefs)
      : super(_loadInitial(_prefs));

  static String _loadInitial(SharedPreferences? prefs) {
    final saved = prefs?.getString(AppConfig.serverUrlKey)?.trim();
    if (saved != null && saved.isNotEmpty) {
      return saved.replaceAll(RegExp(r'/+$'), '');
    }
    return AppConfig.baseUrl;
  }

  Future<void> setBaseUrl(String url) async {
    final clean = url.trim().replaceAll(RegExp(r'/+$'), '');
    if (clean.isEmpty) return;
    state = clean;
    await _prefs?.setString(AppConfig.serverUrlKey, clean);
  }

  Future<void> resetToDefault() async {
    state = AppConfig.baseUrl;
    await _prefs?.remove(AppConfig.serverUrlKey);
  }
}

final sharedPrefsProvider = FutureProvider<SharedPreferences>(
  (ref) => SharedPreferences.getInstance(),
);

final baseUrlProvider = StateNotifierProvider<BaseUrlNotifier, String>((ref) {
  final prefs = ref.watch(sharedPrefsProvider).asData?.value;
  return BaseUrlNotifier(prefs);
});

final Provider<ApiService> apiServiceProvider = Provider<ApiService>((ref) {
  final baseUrl = ref.watch(baseUrlProvider);
  return ApiService(
    baseUrl: baseUrl,
    onUnauthorized: () {
      // Late-bound: authProvider is read lazily when the callback fires,
      // not during provider construction — this breaks the cycle.
      ref.read(authProvider.notifier).handleUnauthorized();
    },
  );
});

// ─── Auth State ──────────────────────────────────────────────────────────────

enum LoginResult { success, requires2fa, failed }

class AuthState {
  final UserModel? user;
  final String? token;
  final bool isLoading;
  final bool isInitializing;
  final bool requires2fa;
  final String? pending2faEmail;
  final String? error;

  const AuthState({
    this.user,
    this.token,
    this.isLoading = false,
    this.isInitializing = false,
    this.requires2fa = false,
    this.pending2faEmail,
    this.error,
  });

  bool get isAuthenticated => user != null && token != null && token!.isNotEmpty;

  AuthState copyWith({
    UserModel? user,
    String? token,
    bool? isLoading,
    bool? isInitializing,
    bool? requires2fa,
    String? pending2faEmail,
    String? error,
    bool clearError = false,
    bool clearUser = false,
    bool clear2fa = false,
  }) =>
      AuthState(
        user: clearUser ? null : (user ?? this.user),
        token: clearUser ? null : (token ?? this.token),
        isLoading: isLoading ?? this.isLoading,
        isInitializing: isInitializing ?? this.isInitializing,
        requires2fa: clear2fa ? false : (requires2fa ?? this.requires2fa),
        pending2faEmail: clear2fa ? null : (pending2faEmail ?? this.pending2faEmail),
        error: clearError ? null : (error ?? this.error),
      );
}

class AuthNotifier extends StateNotifier<AuthState> {
  final ApiService Function() _getApi;
  final SharedPreferences? _prefs;
  final TokenStorage _tokenStorage;
  bool _disposed = false;

  AuthNotifier(
    this._getApi,
    this._prefs,
    this._tokenStorage, {
    bool restoreOnInit = true,
  }) : super(AuthState(isInitializing: restoreOnInit)) {
    if (restoreOnInit) {
      _restoreSession();
    }
  }

  ApiService get _api => _getApi();

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  Future<void> _restoreSession() async {
    String? token = await _tokenStorage.readToken();
    // Migrate legacy SharedPreferences token if present
    token ??= _prefs?.getString(AppConfig.tokenKey);
    final userJson = _prefs?.getString(AppConfig.userKey);

    if (token != null && token.isNotEmpty && userJson != null) {
      try {
        final cachedUser = UserModel.fromJson(jsonDecode(userJson) as Map<String, dynamic>);
        if (!_disposed) {
          state = AuthState(user: cachedUser, token: token, isInitializing: false);
        }
        // Validate token and sync latest user profile from server
        await _tokenStorage.writeToken(token);
        await _prefs?.remove(AppConfig.tokenKey);
        try {
          final fresh = await _api.getMe(token: token);
          await _prefs?.setString(AppConfig.userKey, jsonEncode(fresh.toJson()));
          if (!_disposed) {
            state = AuthState(user: fresh, token: token, isInitializing: false);
          }
        } on ApiException catch (e) {
          if (e.statusCode == 401 || e.statusCode == 403) {
            await handleUnauthorized();
          }
        }
        return;
      } catch (_) {
        await handleUnauthorized();
        return;
      }
    }
    if (!_disposed) {
      state = const AuthState(isInitializing: false);
    }
  }

  Future<void> _persistAuthenticatedSession(UserModel user, String token) async {
    await _tokenStorage.writeToken(token);
    await _prefs?.setString(AppConfig.userKey, jsonEncode(user.toJson()));
    if (!_disposed) {
      state = AuthState(user: user, token: token);
    }
  }

  Future<LoginResult> login(String email, String password) async {
    state = state.copyWith(isLoading: true, clearError: true, clear2fa: true);
    try {
      final data = await _api.login(email, password);
      if (data['requires_2fa'] == true) {
        final targetEmail = (data['email'] ?? email).toString();
        state = state.copyWith(
          isLoading: false,
          requires2fa: true,
          pending2faEmail: targetEmail,
        );
        return LoginResult.requires2fa;
      }
      final rawToken = data['token']?.toString();
      final rawUser = data['user'];
      if (rawToken == null || rawToken.isEmpty || rawUser is! Map<String, dynamic>) {
        state = state.copyWith(
          isLoading: false,
          error: 'Réponse de connexion invalide du serveur.',
        );
        return LoginResult.failed;
      }
      final user = UserModel.fromJson(rawUser);
      await _persistAuthenticatedSession(user, rawToken);
      return LoginResult.success;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return LoginResult.failed;
    } catch (_) {
      state = state.copyWith(isLoading: false, error: 'Erreur réseau lors de la connexion.');
      return LoginResult.failed;
    }
  }

  Future<bool> verifyTwoFa(String code) async {
    final email = state.pending2faEmail;
    if (email == null || email.isEmpty) {
      state = state.copyWith(error: 'Session 2FA expirée.');
      return false;
    }
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final data = await _api.verifyTwoFa(email, code);
      final rawToken = data['token']?.toString();
      final rawUser = data['user'];
      if (rawToken == null || rawToken.isEmpty || rawUser is! Map<String, dynamic>) {
        state = state.copyWith(isLoading: false, error: 'Jeton 2FA manquant.');
        return false;
      }
      await _persistAuthenticatedSession(UserModel.fromJson(rawUser), rawToken);
      return true;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
  }

  void cancelTwoFa() {
    state = state.copyWith(clear2fa: true, clearError: true);
  }

  Future<bool> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    required String role,
  }) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      await _api.register(
        firstName: firstName,
        lastName: lastName,
        email: email,
        password: password,
        role: role,
      );
      state = state.copyWith(isLoading: false);
      return true;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
  }

  Future<bool> verifyRegistration(String email, String code) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final data = await _api.verifyRegistration(email, code);
      final rawToken = data['token']?.toString();
      final rawUser = data['user'];
      if (rawToken == null || rawToken.isEmpty || rawUser is! Map<String, dynamic>) {
        state = state.copyWith(isLoading: false, error: 'Réponse de validation invalide.');
        return false;
      }
      await _persistAuthenticatedSession(UserModel.fromJson(rawUser), rawToken);
      return true;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
  }

  Future<void> refreshProfile() async {
    final token = state.token;
    if (token == null || token.isEmpty) return;
    final fresh = await _api.getMe(token: token);
    await _prefs?.setString(AppConfig.userKey, jsonEncode(fresh.toJson()));
    if (!_disposed) {
      state = state.copyWith(user: fresh);
    }
  }

  Future<UserModel> updateProfile({
    String? firstName,
    String? lastName,
    String? fullName,
    String? role,
    String? avatarDataUrl,
    bool? twoFaEnabled,
  }) async {
    final token = state.token;
    if (token == null || token.isEmpty) {
      throw ApiException('Session expirée.');
    }
    final updated = await _api.updateProfile(
      token: token,
      userId: state.user?.id,
      firstName: firstName,
      lastName: lastName,
      fullName: fullName,
      role: role,
      avatarDataUrl: avatarDataUrl,
      twoFaEnabled: twoFaEnabled,
    );
    await _prefs?.setString(AppConfig.userKey, jsonEncode(updated.toJson()));
    if (!_disposed) {
      state = state.copyWith(user: updated);
    }
    return updated;
  }

  Future<void> changePassword(String currentPassword, String newPassword) async {
    final token = state.token;
    if (token == null || token.isEmpty) throw ApiException('Session expirée.');
    await _api.changePassword(
      token: token,
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
  }

  Future<Map<String, bool>> updateNotificationPreferences(Map<String, bool> prefs) async {
    final token = state.token;
    if (token == null || token.isEmpty) throw ApiException('Session expirée.');
    final updatedPrefs = await _api.updateNotificationPreferences(token: token, prefs: prefs);
    if (state.user != null) {
      final nextUser = state.user!.copyWith(notificationPreferences: updatedPrefs);
      await _prefs?.setString(AppConfig.userKey, jsonEncode(nextUser.toJson()));
      if (!_disposed) {
        state = state.copyWith(user: nextUser);
      }
    }
    return updatedPrefs;
  }

  Future<void> logout() async {
    final token = state.token;
    if (token != null && token.isNotEmpty) {
      await _api.logout(token: token);
    }
    await handleUnauthorized();
  }

  Future<void> handleUnauthorized() async {
    await _tokenStorage.deleteToken();
    await _prefs?.remove(AppConfig.tokenKey);
    await _prefs?.remove(AppConfig.userKey);
    if (!_disposed) {
      state = const AuthState(isInitializing: false);
    }
  }

  void clearError() => state = state.copyWith(clearError: true);
}

final StateNotifierProvider<AuthNotifier, AuthState> authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final prefsAsync = ref.watch(sharedPrefsProvider);
  final tokenStorage = ref.watch(tokenStorageProvider);
  return AuthNotifier(
    () => ref.read(apiServiceProvider),
    prefsAsync.asData?.value,
    tokenStorage,
  );
});

// ─── Model Info & Symptoms Providers ─────────────────────────────────────────

final modelInfoProvider = FutureProvider<ModelInfoModel>((ref) {
  final api = ref.watch(apiServiceProvider);
  return api.getModelInfo();
});

final symptomsProvider = FutureProvider<List<SymptomModel>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return api.getSymptoms(token: token);
});

// ─── Selected Symptoms (for Diagnosis) ───────────────────────────────────────

class SelectedSymptomsNotifier extends StateNotifier<Set<String>> {
  SelectedSymptomsNotifier() : super({});

  void toggle(String key) {
    final newState = Set<String>.from(state);
    if (newState.contains(key)) {
      newState.remove(key);
    } else {
      newState.add(key);
    }
    state = newState;
  }

  void clear() => state = {};
}

final selectedSymptomsProvider =
    StateNotifierProvider<SelectedSymptomsNotifier, Set<String>>(
  (ref) => SelectedSymptomsNotifier(),
);

final symptomSearchProvider = StateProvider<String>((ref) => '');

final filteredSymptomsProvider = Provider<AsyncValue<List<SymptomModel>>>((ref) {
  final symptomsAsync = ref.watch(symptomsProvider);
  final query = ref.watch(symptomSearchProvider).toLowerCase().trim();
  return symptomsAsync.whenData((list) => query.isEmpty
      ? list
      : list.where((s) => s.label.toLowerCase().contains(query)).toList());
});

// ─── Diagnosis Provider ───────────────────────────────────────────────────────

class DiagnosisNotifier extends StateNotifier<AsyncValue<DiagnosisResponse?>> {
  final ApiService _api;
  final String? _token;

  DiagnosisNotifier(this._api, this._token) : super(const AsyncData(null));

  Future<void> predict(List<String> symptoms) async {
    state = const AsyncLoading();
    try {
      final result = await _api.predict(symptoms, token: _token);
      state = AsyncData(result);
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  void reset() => state = const AsyncData(null);
}

final diagnosisProvider =
    StateNotifierProvider<DiagnosisNotifier, AsyncValue<DiagnosisResponse?>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return DiagnosisNotifier(api, token);
});

// ─── Patients Provider (Real Backend Persistence) ─────────────────────────────

class PatientsNotifier extends StateNotifier<AsyncValue<List<PatientModel>>> {
  final ApiService _api;
  final String? _token;

  PatientsNotifier(this._api, this._token) : super(const AsyncLoading()) {
    load();
  }

  Future<void> load() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      state = const AsyncData([]);
      return;
    }
    state = const AsyncLoading();
    try {
      final list = await _api.getPatients(token: token);
      state = AsyncData(list);
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  Future<PatientModel> createPatient(Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final created = await _api.createPatient(token: token, payload: payload);
    final current = state.value ?? const [];
    state = AsyncData([created, ...current]);
    return created;
  }

  Future<PatientModel> updatePatient(String patientId, Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final updated = await _api.updatePatient(
      token: token,
      patientId: patientId,
      payload: payload,
    );
    final current = state.value ?? const [];
    state = AsyncData(current.map((p) => p.id == patientId ? updated : p).toList());
    return updated;
  }

  Future<void> deletePatient(String patientId) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    await _api.deletePatient(token: token, patientId: patientId);
    final current = state.value ?? const [];
    state = AsyncData(current.where((p) => p.id != patientId).toList());
  }
}

final patientsProvider = StateNotifierProvider<PatientsNotifier, AsyncValue<List<PatientModel>>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return PatientsNotifier(api, token);
});

final patientSearchProvider = StateProvider<String>((ref) => '');
final filteredPatientsProvider = Provider<AsyncValue<List<PatientModel>>>((ref) {
  final patientsAsync = ref.watch(patientsProvider);
  final query = ref.watch(patientSearchProvider).toLowerCase().trim();

  return patientsAsync.whenData((list) {
    if (query.isEmpty) return list;
    return list
        .where((p) =>
            p.fullName.toLowerCase().contains(query) ||
            (p.type ?? '').toLowerCase().contains(query) ||
            (p.cin ?? '').toLowerCase().contains(query))
        .toList();
  });
});

// ─── Consultation History Provider (Real Backend Persistence) ─────────────────

class HistoryNotifier extends StateNotifier<AsyncValue<List<ConsultationRecord>>> {
  final ApiService _api;
  final String? _token;

  HistoryNotifier(this._api, this._token) : super(const AsyncLoading()) {
    load();
  }

  Future<void> load() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      state = const AsyncData([]);
      return;
    }
    state = const AsyncLoading();
    try {
      final list = await _api.getHistory(token: token);
      state = AsyncData(list);
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  Future<ConsultationRecord> createConsultation({
    String? patientId,
    required String patientName,
    required List<String> symptoms,
    required List<PredictionResult> predictions,
    required String predictedDisease,
    required double confidence,
    required String modelVersion,
    String notes = '',
  }) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final created = await _api.createConsultation(
      token: token,
      patientId: patientId,
      patientName: patientName,
      symptoms: symptoms,
      predictions: predictions,
      predictedDisease: predictedDisease,
      confidence: confidence,
      modelVersion: modelVersion,
      notes: notes,
    );
    final current = state.value ?? const [];
    state = AsyncData([created, ...current]);
    return created;
  }

  Future<ConsultationRecord> updateConsultation(String id, {String? notes}) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final updated = await _api.updateConsultation(token: token, consultationId: id, notes: notes);
    final current = state.value ?? const [];
    state = AsyncData(current.map((r) => r.id == id ? updated : r).toList());
    return updated;
  }

  Future<void> deleteConsultation(String id) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    await _api.deleteConsultation(token: token, consultationId: id);
    final current = state.value ?? const [];
    state = AsyncData(current.where((r) => r.id != id).toList());
  }
}

final historyProvider =
    StateNotifierProvider<HistoryNotifier, AsyncValue<List<ConsultationRecord>>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return HistoryNotifier(api, token);
});

final historySearchProvider = StateProvider<String>((ref) => '');
final filteredHistoryProvider = Provider<AsyncValue<List<ConsultationRecord>>>((ref) {
  final historyAsync = ref.watch(historyProvider);
  final query = ref.watch(historySearchProvider).toLowerCase().trim();

  return historyAsync.whenData((list) {
    if (query.isEmpty) return list;
    return list
        .where((r) =>
            r.patientName.toLowerCase().contains(query) ||
            r.predictedDisease.toLowerCase().contains(query))
        .toList();
  });
});

// ─── Clinical Dynamic Entities & Stats Providers ─────────────────────────────

final statsProvider = FutureProvider<StatsModel>((ref) async {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  if (token == null || token.isEmpty) return const StatsModel();
  return api.getStats(token: token);
});

class ExamensNotifier extends StateNotifier<AsyncValue<List<ExamenModel>>> {
  final ApiService _api;
  final String? _token;

  ExamensNotifier(this._api, this._token) : super(const AsyncLoading()) {
    load();
  }

  Future<void> load() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      state = const AsyncData([]);
      return;
    }
    state = const AsyncLoading();
    try {
      state = AsyncData(await _api.getExamens(token: token));
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  Future<void> create(Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final created = await _api.createExamen(token: token, payload: payload);
    state = AsyncData([created, ...(state.value ?? const [])]);
  }

  Future<void> update(String id, Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final updated = await _api.updateExamen(token: token, id: id, payload: payload);
    state = AsyncData((state.value ?? const []).map((e) => e.id == id ? updated : e).toList());
  }

  Future<void> delete(String id) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    await _api.deleteExamen(token: token, id: id);
    state = AsyncData((state.value ?? const []).where((e) => e.id != id).toList());
  }
}

final examensProvider = StateNotifierProvider<ExamensNotifier, AsyncValue<List<ExamenModel>>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return ExamensNotifier(api, token);
});

class OrdonnancesNotifier extends StateNotifier<AsyncValue<List<OrdonnanceModel>>> {
  final ApiService _api;
  final String? _token;

  OrdonnancesNotifier(this._api, this._token) : super(const AsyncLoading()) {
    load();
  }

  Future<void> load() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      state = const AsyncData([]);
      return;
    }
    state = const AsyncLoading();
    try {
      state = AsyncData(await _api.getOrdonnances(token: token));
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  Future<void> create(Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final created = await _api.createOrdonnance(token: token, payload: payload);
    state = AsyncData([created, ...(state.value ?? const [])]);
  }

  Future<void> update(String id, Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final updated = await _api.updateOrdonnance(token: token, id: id, payload: payload);
    state = AsyncData((state.value ?? const []).map((e) => e.id == id ? updated : e).toList());
  }

  Future<void> delete(String id) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    await _api.deleteOrdonnance(token: token, id: id);
    state = AsyncData((state.value ?? const []).where((e) => e.id != id).toList());
  }
}

final ordonnancesProvider =
    StateNotifierProvider<OrdonnancesNotifier, AsyncValue<List<OrdonnanceModel>>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return OrdonnancesNotifier(api, token);
});

class RendezVousNotifier extends StateNotifier<AsyncValue<List<RendezVousModel>>> {
  final ApiService _api;
  final String? _token;

  RendezVousNotifier(this._api, this._token) : super(const AsyncLoading()) {
    load();
  }

  Future<void> load() async {
    final token = _token;
    if (token == null || token.isEmpty) {
      state = const AsyncData([]);
      return;
    }
    state = const AsyncLoading();
    try {
      state = AsyncData(await _api.getRendezVous(token: token));
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  Future<void> create(Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final created = await _api.createRendezVous(token: token, payload: payload);
    state = AsyncData([created, ...(state.value ?? const [])]);
  }

  Future<void> update(String id, Map<String, dynamic> payload) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    final updated = await _api.updateRendezVous(token: token, id: id, payload: payload);
    state = AsyncData((state.value ?? const []).map((e) => e.id == id ? updated : e).toList());
  }

  Future<void> delete(String id) async {
    final token = _token;
    if (token == null || token.isEmpty) throw ApiException('Authentification requise.');
    await _api.deleteRendezVous(token: token, id: id);
    state = AsyncData((state.value ?? const []).where((e) => e.id != id).toList());
  }
}

final rendezVousProvider =
    StateNotifierProvider<RendezVousNotifier, AsyncValue<List<RendezVousModel>>>((ref) {
  final api = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return RendezVousNotifier(api, token);
});

// ─── Theme Mode & Locale ─────────────────────────────────────────────────────

final themeModeProvider = StateProvider<bool>((ref) => false);
final localeProvider = StateProvider<String>((ref) => 'fr');

class Tr {
  static const Map<String, Map<String, String>> strings = {
    'fr': {
      'home': 'Accueil',
      'patients': 'Patients',
      'history': 'Historique',
      'settings': 'Paramètres',
      'ai_diag': 'Diagnostic IA',
      'recent_consults': 'Consultations récentes',
      'search_patient': 'Rechercher un patient...',
      'search_symptom': 'Rechercher un symptôme...',
      'no_consult': 'Aucune consultation',
    },
    'en': {
      'home': 'Home',
      'patients': 'Patients',
      'history': 'History',
      'settings': 'Settings',
      'ai_diag': 'AI Diagnosis',
      'recent_consults': 'Recent Consultations',
      'search_patient': 'Search patient...',
      'search_symptom': 'Search symptom...',
      'no_consult': 'No consultations',
    },
    'ar': {
      'home': 'الرئيسية',
      'patients': 'المرضى',
      'history': 'السجل',
      'settings': 'الإعدادات',
      'ai_diag': 'تشخيص الذكاء الاصطناعي',
      'recent_consults': 'الاستشارات الأخيرة',
      'search_patient': 'ابحث عن مريض...',
      'search_symptom': 'ابحث عن عرض...',
      'no_consult': 'لا توجد استشارات',
    }
  };

  static String get(String lang, String key) {
    return strings[lang]?[key] ?? strings['fr']![key] ?? key;
  }
}
