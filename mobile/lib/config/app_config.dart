// ─── App Constants & Configuration ──────────────────────────────────────────
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;

class AppConfig {
  /// Optional compile-time override via `--dart-define=API_URL=https://api.example.com`
  static const String envApiUrl = String.fromEnvironment('API_URL', defaultValue: '');

  static String get baseUrl {
    if (envApiUrl.trim().isNotEmpty) {
      return envApiUrl.trim().replaceAll(RegExp(r'/+$'), '');
    }
    if (kIsWeb) {
      return 'http://127.0.0.1:8000';
    }
    if (Platform.isAndroid) {
      return 'http://10.0.2.2:8000';
    }
    return 'http://127.0.0.1:8000';
  }

  // Auth Endpoints
  static const String login              = '/api/auth/login';
  static const String verify2fa          = '/api/auth/verify-2fa';
  static const String register           = '/api/auth/register';
  static const String verifyRegistration = '/api/auth/verify-registration';
  static const String forgotPassword     = '/api/auth/forgot-password';
  static const String verifyCode         = '/api/auth/verify-code';
  static const String resetPassword      = '/api/auth/reset-password';
  static const String me                 = '/api/auth/me';
  static const String refreshToken       = '/api/auth/refresh';
  static const String logout             = '/api/auth/logout';
  static const String profile            = '/api/auth/profile';
  static const String changePassword     = '/api/auth/change-password';
  static const String preferences        = '/api/auth/preferences';
  static const String users              = '/api/auth/users';

  // Clinical Endpoints
  static const String patients           = '/api/patients';
  static const String consultations      = '/api/consultations';
  static const String history            = '/api/history';
  static const String stats              = '/api/stats';
  static const String dynamicExamens     = '/api/dynamic/examens';
  static const String dynamicOrdonnances = '/api/dynamic/ordonnances';
  static const String dynamicRendezVous  = '/api/dynamic/rendezvous';

  // Admin Endpoints
  static const String adminSettings      = '/api/admin/settings';
  static const String adminBackup        = '/api/admin/backup';
  static const String adminAuditLogs     = '/api/admin/audit-logs';

  // AI & Imaging Endpoints
  static const String modelInfo          = '/api/model/info';
  static const String symptoms           = '/api/symptoms';
  static const String predict            = '/api/predict';
  static const String predictImage       = '/api/predict_image';
  static const String datasetUpload      = '/api/dataset/upload';
  static const String aiStatus           = '/api/ai/status';
  static const String aiExtractSymptoms  = '/api/ai/extract-symptoms';
  static const String aiChat             = '/api/ai/chat';
  static const String aiRag              = '/api/ai/rag';
  static const String aiGenerateReport   = '/api/ai/generate-report';

  // Storage Keys
  static const String tokenKey           = 'auth_token';
  static const String userKey            = 'auth_user';
  static const String serverUrlKey       = 'server_base_url';
}
