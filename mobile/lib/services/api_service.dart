import 'dart:convert';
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
  ApiService({required String baseUrl}) : _base = baseUrl;

  Map<String, String> _headers({String? token}) => {
        'Content-Type': 'application/json',
        if (token != null) 'Authorization': 'Bearer $token',
      };

  Future<dynamic> _get(String path, {String? token}) async {
    final uri = Uri.parse('$_base$path');
    try {
      final res = await http.get(uri, headers: _headers(token: token))
          .timeout(const Duration(seconds: 15));
      return _handleResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      throw ApiException('Impossible de joindre le serveur. Vérifiez votre connexion.');
    }
  }

  Future<dynamic> _post(String path, Map<String, dynamic> body, {String? token}) async {
    final uri = Uri.parse('$_base$path');
    try {
      final res = await http.post(
        uri,
        headers: _headers(token: token),
        body: jsonEncode(body),
      ).timeout(const Duration(seconds: 15));
      return _handleResponse(res);
    } on ApiException {
      rethrow;
    } catch (e) {
      throw ApiException('Impossible de joindre le serveur. Vérifiez votre connexion.');
    }
  }

  dynamic _handleResponse(http.Response res) {
    final data = jsonDecode(utf8.decode(res.bodyBytes));
    if (res.statusCode >= 200 && res.statusCode < 300) return data;
    final detail = (data is Map) ? (data['detail'] ?? data['message'] ?? 'Erreur inconnue') : 'Erreur inconnue';
    throw ApiException(detail.toString(), statusCode: res.statusCode);
  }

  // ─── Auth ─────────────────────────────────────────────────────────────────

  Future<Map<String, dynamic>> login(String email, String password) async {
    final data = await _post(AppConfig.login, {'email': email, 'password': password});
    return data as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> register({
    required String firstName,
    required String lastName,
    required String email,
    required String password,
    required String role,
  }) async {
    final data = await _post(AppConfig.register, {
      'firstName': firstName,
      'lastName':  lastName,
      'full_name': '$firstName $lastName',
      'email':     email,
      'password':  password,
      'role':      role,
    });
    return data as Map<String, dynamic>;
  }

  // ─── Symptoms ─────────────────────────────────────────────────────────────

  Future<List<SymptomModel>> getSymptoms({String? token}) async {
    final data = await _get(AppConfig.symptoms, token: token) as List<dynamic>;
    return data.map((e) => SymptomModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ─── Predict ──────────────────────────────────────────────────────────────

  Future<DiagnosisResponse> predict(List<String> symptomKeys, {String? token}) async {
    final data = await _post(
      AppConfig.predict,
      {'symptoms': symptomKeys},
      token: token,
    ) as Map<String, dynamic>;
    return DiagnosisResponse.fromJson(data);
  }

  // ─── Patients ─────────────────────────────────────────────────────────────

  Future<List<PatientModel>> getPatients({String? token}) async {
    final data = await _get(AppConfig.patients, token: token) as List<dynamic>;
    return data.map((e) => PatientModel.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ─── History ─────────────────────────────────────────────────────────────

  Future<List<ConsultationRecord>> getHistory({String? token}) async {
    final data = await _get(AppConfig.history, token: token) as List<dynamic>;
    return data.map((e) => ConsultationRecord.fromJson(e as Map<String, dynamic>)).toList();
  }

  // ─── Image Scanner (AI & Dataset) ──────────────────────────────────────────

  Future<Map<String, dynamic>> predictImage(XFile imageFile, {String? symptoms, String? token}) async {
    final uri = Uri.parse('$_base${AppConfig.predictImage}');
    final request = http.MultipartRequest('POST', uri);
    
    if (token != null) {
      request.headers['Authorization'] = 'Bearer $token';
    }
    
    final bytes = await imageFile.readAsBytes();
    request.files.add(http.MultipartFile.fromBytes('file', bytes, filename: imageFile.name));
    if (symptoms != null) {
      request.fields['symptoms'] = symptoms;
    }
    
    try {
      final streamedResponse = await request.send().timeout(const Duration(seconds: 30));
      final response = await http.Response.fromStream(streamedResponse);
      return _handleResponse(response) as Map<String, dynamic>;
    } catch (e) {
      throw ApiException("Erreur lors de l'analyse de l'image. $e");
    }
  }

  Future<Map<String, dynamic>> uploadToDataset(XFile imageFile, String label, {String? notes, String? token}) async {
    final uri = Uri.parse('$_base${AppConfig.datasetUpload}');
    final request = http.MultipartRequest('POST', uri);
    
    if (token != null) {
      request.headers['Authorization'] = 'Bearer $token';
    }
    
    final bytes = await imageFile.readAsBytes();
    request.files.add(http.MultipartFile.fromBytes('file', bytes, filename: imageFile.name));
    request.fields['label'] = label;
    if (notes != null && notes.isNotEmpty) {
      request.fields['notes'] = notes;
    }
    
    try {
      final streamedResponse = await request.send().timeout(const Duration(seconds: 30));
      final response = await http.Response.fromStream(streamedResponse);
      return _handleResponse(response) as Map<String, dynamic>;
    } catch (e) {
      throw ApiException("Erreur lors de l'upload du dataset. $e");
    }
  }
}
