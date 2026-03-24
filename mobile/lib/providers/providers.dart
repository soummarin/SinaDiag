import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/app_config.dart';
import '../models/models.dart';
import '../services/api_service.dart';

// ─── Service Providers ───────────────────────────────────────────────────────

final baseUrlProvider = StateProvider<String>((ref) => AppConfig.baseUrl);

final apiServiceProvider = Provider<ApiService>((ref) {
  final baseUrl = ref.watch(baseUrlProvider);
  return ApiService(baseUrl: baseUrl);
});

final sharedPrefsProvider = FutureProvider<SharedPreferences>(
  (ref) => SharedPreferences.getInstance(),
);

// ─── Auth State ──────────────────────────────────────────────────────────────

class AuthState {
  final UserModel? user;
  final String? token;
  final bool isLoading;
  final String? error;

  const AuthState({
    this.user,
    this.token,
    this.isLoading = false,
    this.error,
  });

  bool get isAuthenticated => user != null && token != null;

  AuthState copyWith({
    UserModel? user,
    String? token,
    bool? isLoading,
    String? error,
    bool clearError = false,
    bool clearUser  = false,
  }) =>
      AuthState(
        user:      clearUser  ? null : (user      ?? this.user),
        token:     clearUser  ? null : (token     ?? this.token),
        isLoading: isLoading  ?? this.isLoading,
        error:     clearError ? null : (error     ?? this.error),
      );
}

class AuthNotifier extends StateNotifier<AuthState> {
  final ApiService _api;
  final SharedPreferences _prefs;

  AuthNotifier(this._api, this._prefs) : super(const AuthState()) {
    _restoreSession();
  }

  void _restoreSession() {
    final token    = _prefs.getString(AppConfig.tokenKey);
    final userJson = _prefs.getString(AppConfig.userKey);
    if (token != null && userJson != null) {
      try {
        final user = UserModel.fromJson(jsonDecode(userJson) as Map<String, dynamic>);
        state = AuthState(user: user, token: token);
      } catch (_) {}
    }
  }

  Future<bool> login(String email, String password) async {
    state = state.copyWith(isLoading: true, clearError: true);
    try {
      final data  = await _api.login(email, password);
      final user  = UserModel.fromJson(data['user'] as Map<String, dynamic>);
      final token = data['token'] as String;
      await _prefs.setString(AppConfig.tokenKey, token);
      await _prefs.setString(AppConfig.userKey, jsonEncode(user.toJson()));
      state = AuthState(user: user, token: token);
      return true;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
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
        lastName:  lastName,
        email:     email,
        password:  password,
        role:      role,
      );
      state = state.copyWith(isLoading: false);
      return true;
    } on ApiException catch (e) {
      state = state.copyWith(isLoading: false, error: e.message);
      return false;
    }
  }

  Future<void> logout() async {
    await _prefs.remove(AppConfig.tokenKey);
    await _prefs.remove(AppConfig.userKey);
    state = const AuthState();
  }

  void clearError() => state = state.copyWith(clearError: true);
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>((ref) {
  final prefs = ref.watch(sharedPrefsProvider).asData?.value;
  if (prefs == null) return AuthNotifier(ref.watch(apiServiceProvider), _MockPrefs());
  return AuthNotifier(ref.watch(apiServiceProvider), prefs);
});

// Minimal stub for before SharedPreferences is ready
class _MockPrefs implements SharedPreferences {
  @override dynamic noSuchMethod(Invocation i) => null;
  @override String? getString(String key) => null;
  @override Future<bool> setString(String key, String value) async => false;
  @override Future<bool> remove(String key) async => false;
}


// ─── Symptoms Provider ───────────────────────────────────────────────────────

final symptomsProvider = FutureProvider<List<SymptomModel>>((ref) {
  final api   = ref.watch(apiServiceProvider);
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


// ─── Symptom Search (filter query) ───────────────────────────────────────────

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
    } on ApiException catch (e) {
      state = AsyncError(e, StackTrace.current);
    }
  }

  void reset() => state = const AsyncData(null);
}

final diagnosisProvider =
    StateNotifierProvider<DiagnosisNotifier, AsyncValue<DiagnosisResponse?>>((ref) {
  final api   = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return DiagnosisNotifier(api, token);
});


// ─── Patients Provider ────────────────────────────────────────────────────────

class PatientsNotifier extends StateNotifier<AsyncValue<List<PatientModel>>> {
  final ApiService _api;
  final String? _token;

  PatientsNotifier(this._api, this._token) : super(const AsyncLoading()) {
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await _api.getPatients(token: _token);
      state = AsyncData(list);
    } catch (e, st) {
      state = AsyncError(e, st);
    }
  }

  void addPatientLocal(PatientModel p) {
    if (state is AsyncData) {
      final currentList = state.value!;
      state = AsyncData([p, ...currentList]);
    }
  }
}

final patientsProvider = StateNotifierProvider<PatientsNotifier, AsyncValue<List<PatientModel>>>((ref) {
  final api   = ref.watch(apiServiceProvider);
  final token = ref.watch(authProvider).token;
  return PatientsNotifier(api, token);
});

final patientSearchProvider = StateProvider<String>((ref) => '');
final filteredPatientsProvider = Provider<AsyncValue<List<PatientModel>>>((ref) {
  final patientsAsync = ref.watch(patientsProvider);
  final query = ref.watch(patientSearchProvider).toLowerCase().trim();
  
  return patientsAsync.whenData((list) {
    if (query.isEmpty) return list;
    return list.where((p) => p.fullName.toLowerCase().contains(query)).toList();
  });
});


// ─── History (in-memory consultation history) ────────────────────────────────

class HistoryNotifier extends StateNotifier<List<ConsultationRecord>> {
  HistoryNotifier() : super(_mockHistory);

  void addRecord(ConsultationRecord record) {
    state = [record, ...state];
  }
}

// Mock history data for demo
final _mockHistory = [
  ConsultationRecord(
    id: 'C001',
    patientName: 'Sarah Martin',
    predictedDisease: 'Fungal Infection',
    confidence: 92.5,
    date: DateTime.now().subtract(const Duration(hours: 3)),
    symptoms: ['itching', 'skin_rash', 'chills'],
  ),
  ConsultationRecord(
    id: 'C002',
    patientName: 'Ahmed Ben Ali',
    predictedDisease: 'Pneumonia',
    confidence: 87.0,
    date: DateTime.now().subtract(const Duration(days: 1)),
    symptoms: ['high_fever', 'cough', 'chest_pain', 'breathlessness'],
  ),
  ConsultationRecord(
    id: 'C003',
    patientName: 'Patient Inconnu',
    predictedDisease: 'Migraine',
    confidence: 78.3,
    date: DateTime.now().subtract(const Duration(days: 2)),
    symptoms: ['headache', 'nausea', 'sensitivity_to_light'],
  ),
];

final historyProvider =
    StateNotifierProvider<HistoryNotifier, List<ConsultationRecord>>(
  (ref) => HistoryNotifier(),
);

final historySearchProvider = StateProvider<String>((ref) => '');
final filteredHistoryProvider = Provider<List<ConsultationRecord>>((ref) {
  final history = ref.watch(historyProvider);
  final query = ref.watch(historySearchProvider).toLowerCase().trim();
  if (query.isEmpty) return history;
  return history.where((r) => r.patientName.toLowerCase().contains(query)).toList();
});


// ─── Theme Mode ──────────────────────────────────────────────────────────────

final themeModeProvider = StateProvider<bool>((ref) => false); // false = light
