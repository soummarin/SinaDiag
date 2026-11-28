import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:image_picker/image_picker.dart';
import '../config/app_config.dart';
import '../models/models.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;
  ApiException(this.message, {this.statusCode});

  @override
  String toString() => message;
}

class ApiService {
  final String _base;
  final http.Client _client;
  final VoidCallback? onUnauthorized;

  ApiService({
    required String baseUrl,
    http.Client? client,
    this.onUnauthorized,
  })  : _base = baseUrl.replaceAll(RegExp(r'/+$'), ''),
        _client = client ?? http.Client();

  String get baseUrl => _base;

  Map<String, String> _headers({String? token}) => {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
      };

  Future<dynamic> _request(
    String method,
    String path, {
    Map<String, dynamic>? body,
    String? token,
    bool triggerAuthRedirect = true,
  }) async {
    final uri = Uri.parse('$_base$path');
    final headers = _headers(token: token);
    const timeout = Duration(seconds: 15);

    try {
      late final http.Response res;
      switch (method) {
        case 'GET':
          res = await _client.get(uri, headers: headers).timeout(timeout);
          break;
        case 'POST':
          res = await _client
              .post(uri, headers: headers, body: body != null ? jsonEncode(body) : null)
              .timeout(timeout);
          break;
        case 'PUT':
          res = await _client
              .put(uri, headers: headers, body: body != null ? jsonEncode(body) : null)
              .timeout(timeout);
          break;
        case 'PATCH':
          res = await _client
              .patch(uri, headers: headers, body: body != null ? jsonEncode(body) : null)
              .timeout(timeout);
          break;
        case 'DELETE':
          res = await _client.delete(uri, headers: headers).timeout(timeout);
          break;
        default:
          throw ApiException('Méthode HTTP non supportée: $method');
      }
      return _handleResponse(res, triggerAuthRedirect: triggerAuthRedirect && token != null);
    } on ApiException {
      rethrow;
    } catch (_) {
      throw ApiException('Impossible de joindre le serveur. Vérifiez votre connexion.');
    }
  }

  dynamic _handleResponse(http.Response res, {bool triggerAuthRedirect = false}) {
    dynamic data;
    try {
      if (res.bodyBytes.isNotEmpty) {
        final decoded = utf8.decode(res.bodyBytes, allowMalformed: true);
        data = jsonDecode(decoded);
      } else {
        data = <String, dynamic>{};
      }
    } catch (_) {
      data = <String, dynamic>{};
    }
    if (res.statusCode >= 200 && res.statusCode < 300) {
      if (data is Map && data is! Map<String, dynamic>) {
        return Map<String, dynamic>.from(data);
      }
      return data;
    }
    if (res.statusCode == 401 && triggerAuthRedirect) {
      onUnauthorized?.call();
    }
    String detail = 'Erreur inconnue (${res.statusCode})';
    if (data is Map && data['detail'] != null) {
      final raw = data['detail'];
      if (raw is List && raw.isNotEmpty) {
        detail = raw.map((e) => (e is Map ? (e['msg'] ?? e.toString()) : e.toString())).join(' • ');
      } else {
        detail = raw.toString();
      }
    } else if (data is Map && data['message'] != null) {
      detail = data['message'].toString();
    }
    throw ApiException(detail, statusCode: res.statusCode);
  }

  // ─── Auth ─────────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> login(String email, String password) async {
    final data = await _request(
      'POST',
      AppConfig.login,
      body: {'email': email, 'password': password},
      triggerAuthRedirect: false,
    );
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> verifyTwoFa(String email, String code) async {
    final data = await _request(
      'POST',
      AppConfig.verify2fa,
      body: {'email': email, 'code': code},
      triggerAuthRedirect: false,
    );
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    required String role,
  }) async {
    final data = await _request(
      'POST',
      AppConfig.register,
      body: {
        'firstName': firstName,
        'lastName': lastName,
        'full_name': '$firstName $lastName'.trim(),
        'email': email,
        'password': password,
        'role': role,
      },
      triggerAuthRedirect: false,
    );
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> verifyRegistration(String email, String code) async {
    final data = await _request(
      'POST',
      AppConfig.verifyRegistration,
      body: {'email': email, 'code': code},
      triggerAuthRedirect: false,
    );
    return data as Map<String, dynamic>;
  }

  Future<void> forgotPassword(String email) async {
    await _request(
      'POST',
      AppConfig.forgotPassword,
      body: {'email': email},
      triggerAuthRedirect: false,
    );
  }

  Future<void> verifyResetCode(String email, String code) async {
    await _request(
      'POST',
      AppConfig.verifyCode,
      body: {'email': email, 'code': code},
      triggerAuthRedirect: false,
    );
  }

  Future<void> resetPassword(String email, String code, String newPassword) async {
    await _request(
      'POST',
      AppConfig.resetPassword,
      body: {'email': email, 'code': code, 'newPassword': newPassword},
      triggerAuthRedirect: false,
    );
  }

  Future<UserModel> getMe({required String token}) async {
    final data = await _request('GET', AppConfig.me, token: token) as Map<String, dynamic>;
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<void> logout({required String token}) async {
    try {
      await _request('POST', AppConfig.logout, token: token, triggerAuthRedirect: false);
    } catch (_) {
      // Best-effort revocation; local session still clears
    }
  }

  Future<UserModel> updateProfile({
    required String token,
    String? userId,
    String? firstName,
    String? lastName,
    String? fullName,
    String? role,
    String? avatarDataUrl,
    bool? twoFaEnabled,
  }) async {
    final body = <String, dynamic>{
      if (userId != null) 'user_id': userId,
      if (firstName != null) 'firstName': firstName,
      if (lastName != null) 'lastName': lastName,
      if (fullName != null) 'full_name': fullName,
      if (role != null) 'role': role,
      if (avatarDataUrl != null) 'avatar_url': avatarDataUrl,
      if (twoFaEnabled != null) 'two_fa_enabled': twoFaEnabled,
    };
    final data = await _request('PUT', AppConfig.profile, body: body, token: token) as Map<String, dynamic>;
    return UserModel.fromJson(data['user'] as Map<String, dynamic>);
  }

  Future<void> changePassword({
    required String token,
    required String currentPassword,
    required String newPassword,
  }) async {
    await _request(
      'POST',
      AppConfig.changePassword,
      body: {'current_password': currentPassword, 'new_password': newPassword},
      token: token,
    );
  }

  Future<Map<String, bool>> getNotificationPreferences({required String token}) async {
    final data = await _request('GET', AppConfig.preferences, token: token) as Map<String, dynamic>;
    final raw = data['notification_preferences'] as Map<String, dynamic>? ?? {};
    return raw.map((k, v) => MapEntry(k, v == true));
  }

  Future<Map<String, bool>> updateNotificationPreferences({
    required String token,
    required Map<String, bool> prefs,
  }) async {
    final data = await _request(
      'PUT',
      AppConfig.preferences,
      body: prefs,
      token: token,
    ) as Map<String, dynamic>;
    final raw = data['notification_preferences'] as Map<String, dynamic>? ?? {};
    return raw.map((k, v) => MapEntry(k, v == true));
  }

  // ─── Model & Symptoms & Predict ───────────────────────────────────────────

  Future<ModelInfoModel> getModelInfo() async {
    final data = await _request('GET', AppConfig.modelInfo) as Map<String, dynamic>;
    return ModelInfoModel.fromJson(data);
  }

  Future<List<SymptomModel>> getSymptoms({String? token}) async {
    final data = await _request('GET', AppConfig.symptoms, token: token) as List<dynamic>;
    return data.map((e) => SymptomModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<DiagnosisResponse> predict(List<String> symptomKeys, {String? token}) async {
    final data = await _request(
      'POST',
      AppConfig.predict,
      body: {'symptoms': symptomKeys},
      token: token,
    ) as Map<String, dynamic>;
    return DiagnosisResponse.fromJson(data);
  }

  // ─── Patients CRUD ────────────────────────────────────────────────────────

  Future<List<PatientModel>> getPatients({required String token}) async {
    final data = await _request('GET', AppConfig.patients, token: token) as List<dynamic>;
    return data.map((e) => PatientModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<PatientModel> createPatient({
    required String token,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('POST', AppConfig.patients, body: payload, token: token)
        as Map<String, dynamic>;
    return PatientModel.fromJson(data);
  }

  Future<PatientModel> updatePatient({
    required String token,
    required String patientId,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request(
      'PUT',
      '${AppConfig.patients}/$patientId',
      body: payload,
      token: token,
    ) as Map<String, dynamic>;
    return PatientModel.fromJson(data);
  }

  Future<void> deletePatient({required String token, required String patientId}) async {
    await _request('DELETE', '${AppConfig.patients}/$patientId', token: token);
  }

  // ─── Consultations & History ──────────────────────────────────────────────

  Future<List<ConsultationRecord>> getHistory({required String token}) async {
    final data = await _request('GET', AppConfig.consultations, token: token) as List<dynamic>;
    return data.map((e) => ConsultationRecord.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<ConsultationRecord> createConsultation({
    required String token,
    String? patientId,
    required String patientName,
    required List<String> symptoms,
    required List<PredictionResult> predictions,
    required String predictedDisease,
    required double confidence,
    required String modelVersion,
    String notes = '',
  }) async {
    final data = await _request(
      'POST',
      AppConfig.consultations,
      token: token,
      body: {
        if (patientId != null && patientId.isNotEmpty) 'patient_id': patientId,
        'patient_name': patientName,
        'symptoms': symptoms,
        'predictions': predictions.map((p) => p.toJson()).toList(),
        'predicted_disease': predictedDisease,
        'confidence': confidence,
        'model_version': modelVersion,
        'notes': notes,
      },
    ) as Map<String, dynamic>;
    return ConsultationRecord.fromJson(data);
  }

  Future<ConsultationRecord> updateConsultation({
    required String token,
    required String consultationId,
    String? notes,
  }) async {
    final data = await _request(
      'PUT',
      '${AppConfig.consultations}/$consultationId',
      token: token,
      body: {if (notes != null) 'notes': notes},
    ) as Map<String, dynamic>;
    return ConsultationRecord.fromJson(data);
  }

  Future<void> deleteConsultation({
    required String token,
    required String consultationId,
  }) async {
    await _request('DELETE', '${AppConfig.consultations}/$consultationId', token: token);
  }

  // ─── Dynamic Clinical Entities (Examens / Ordonnances / RDV) ──────────────

  Future<List<ExamenModel>> getExamens({required String token}) async {
    final data = await _request('GET', AppConfig.dynamicExamens, token: token) as List<dynamic>;
    return data.map((e) => ExamenModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<ExamenModel> createExamen({
    required String token,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('POST', AppConfig.dynamicExamens, body: payload, token: token)
        as Map<String, dynamic>;
    return ExamenModel.fromJson(data);
  }

  Future<ExamenModel> updateExamen({
    required String token,
    required String id,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('PUT', '${AppConfig.dynamicExamens}/$id', body: payload, token: token)
        as Map<String, dynamic>;
    return ExamenModel.fromJson(data);
  }

  Future<void> deleteExamen({required String token, required String id}) async {
    await _request('DELETE', '${AppConfig.dynamicExamens}/$id', token: token);
  }

  Future<List<OrdonnanceModel>> getOrdonnances({required String token}) async {
    final data = await _request('GET', AppConfig.dynamicOrdonnances, token: token) as List<dynamic>;
    return data.map((e) => OrdonnanceModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<OrdonnanceModel> createOrdonnance({
    required String token,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('POST', AppConfig.dynamicOrdonnances, body: payload, token: token)
        as Map<String, dynamic>;
    return OrdonnanceModel.fromJson(data);
  }

  Future<OrdonnanceModel> updateOrdonnance({
    required String token,
    required String id,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('PUT', '${AppConfig.dynamicOrdonnances}/$id', body: payload, token: token)
        as Map<String, dynamic>;
    return OrdonnanceModel.fromJson(data);
  }

  Future<void> deleteOrdonnance({required String token, required String id}) async {
    await _request('DELETE', '${AppConfig.dynamicOrdonnances}/$id', token: token);
  }

  Future<List<RendezVousModel>> getRendezVous({required String token}) async {
    final data = await _request('GET', AppConfig.dynamicRendezVous, token: token) as List<dynamic>;
    return data.map((e) => RendezVousModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<RendezVousModel> createRendezVous({
    required String token,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('POST', AppConfig.dynamicRendezVous, body: payload, token: token)
        as Map<String, dynamic>;
    return RendezVousModel.fromJson(data);
  }

  Future<RendezVousModel> updateRendezVous({
    required String token,
    required String id,
    required Map<String, dynamic> payload,
  }) async {
    final data = await _request('PUT', '${AppConfig.dynamicRendezVous}/$id', body: payload, token: token)
        as Map<String, dynamic>;
    return RendezVousModel.fromJson(data);
  }

  Future<void> deleteRendezVous({required String token, required String id}) async {
    await _request('DELETE', '${AppConfig.dynamicRendezVous}/$id', token: token);
  }

  // ─── Stats & Admin ────────────────────────────────────────────────────────

  Future<StatsModel> getStats({required String token}) async {
    final data = await _request('GET', AppConfig.stats, token: token) as Map<String, dynamic>;
    return StatsModel.fromJson(data);
  }

  Future<List<UserModel>> getAdminUsers({required String token}) async {
    final data = await _request('GET', AppConfig.users, token: token) as List<dynamic>;
    return data.map((e) => UserModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<UserModel> toggleUserStatus({required String token, required String userId}) async {
    final data = await _request('PATCH', '${AppConfig.users}/$userId/status', token: token)
        as Map<String, dynamic>;
    return UserModel.fromJson(data);
  }

  Future<Map<String, dynamic>> triggerBackup({required String token}) async {
    return await _request('POST', AppConfig.adminBackup, token: token) as Map<String, dynamic>;
  }

  // ─── Image Scanner (AI & Dataset) ──────────────────────────────────────────

  Future<Map<String, dynamic>> predictImage(XFile imageFile, {String? symptoms, String? token}) async {
    final uri = Uri.parse('$_base${AppConfig.predictImage}');
    final request = http.MultipartRequest('POST', uri);

    if (token != null && token.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer $token';
    }

    final bytes = await imageFile.readAsBytes();
    request.files.add(http.MultipartFile.fromBytes('file', bytes, filename: imageFile.name));
    if (symptoms != null && symptoms.isNotEmpty) {
      request.fields['symptoms'] = symptoms;
    }

    try {
      final streamedResponse = await _client.send(request).timeout(const Duration(seconds: 30));
      final response = await http.Response.fromStream(streamedResponse);
      return _handleResponse(response, triggerAuthRedirect: token != null) as Map<String, dynamic>;
    } on ApiException {
      rethrow;
    } catch (_) {
      throw ApiException("Erreur réseau lors de l'analyse de l'image.");
    }
  }

  Future<Map<String, dynamic>> uploadToDataset(XFile imageFile, String label, {String? notes, String? token}) async {
    final uri = Uri.parse('$_base${AppConfig.datasetUpload}');
    final request = http.MultipartRequest('POST', uri);

    if (token != null && token.isNotEmpty) {
      request.headers['Authorization'] = 'Bearer $token';
    }

    final bytes = await imageFile.readAsBytes();
    request.files.add(http.MultipartFile.fromBytes('file', bytes, filename: imageFile.name));
    request.fields['label'] = label;
    if (notes != null && notes.isNotEmpty) {
      request.fields['notes'] = notes;
    }

    try {
      final streamedResponse = await _client.send(request).timeout(const Duration(seconds: 30));
      final response = await http.Response.fromStream(streamedResponse);
      return _handleResponse(response, triggerAuthRedirect: token != null) as Map<String, dynamic>;
    } on ApiException {
      rethrow;
    } catch (_) {
      throw ApiException("Erreur réseau lors de l'envoi vers le dataset.");
    }
  }

  // ─── NLP / RAG / LLM AI Assistant ─────────────────────────────────────────

  Future<Map<String, dynamic>> getAiStatus({required String token}) async {
    return await _request('GET', AppConfig.aiStatus, token: token) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> extractSymptoms({
    required String token,
    required String text,
  }) async {
    return await _request(
      'POST',
      AppConfig.aiExtractSymptoms,
      body: {'text': text},
      token: token,
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> queryRag({
    required String token,
    required String query,
    int topK = 3,
  }) async {
    return await _request(
      'POST',
      AppConfig.aiRag,
      body: {'query': query, 'top_k': topK},
      token: token,
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> aiChat({
    required String token,
    required String message,
    String context = 'general',
    String? topDiagnosis,
    List<String>? symptoms,
  }) async {
    return await _request(
      'POST',
      AppConfig.aiChat,
      body: {
        'message': message,
        'context': context,
        if (topDiagnosis != null) 'top_diagnosis': topDiagnosis,
        if (symptoms != null) 'symptoms': symptoms,
      },
      token: token,
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> generateAiReport({
    required String token,
    required List<String> symptoms,
    required String topDiagnosis,
    List<PredictionResult>? predictions,
    String? patientId,
    String? notes,
  }) async {
    final uri = Uri.parse('$_base${AppConfig.aiGenerateReport}');
    final request = http.MultipartRequest('POST', uri);
    request.headers['Authorization'] = 'Bearer $token';
    request.fields['symptoms'] = symptoms.join(',');
    request.fields['top_diagnosis'] = topDiagnosis;
    if (predictions != null && predictions.isNotEmpty) {
      request.fields['all_predictions'] = jsonEncode(predictions.map((p) => p.toJson()).toList());
    }
    if (patientId != null && patientId.isNotEmpty) {
      request.fields['patient_id'] = patientId;
    }
    if (notes != null && notes.isNotEmpty) {
      request.fields['notes'] = notes;
    }

    try {
      final streamed = await _client.send(request).timeout(const Duration(seconds: 25));
      final response = await http.Response.fromStream(streamed);
      return _handleResponse(response, triggerAuthRedirect: true) as Map<String, dynamic>;
    } on ApiException {
      rethrow;
    } catch (_) {
      throw ApiException('Impossible de générer le rapport clinique.');
    }
  }
}
