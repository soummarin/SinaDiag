// ─── App Constants & Configuration ──────────────────────────────────────────
import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;

class AppConfig {
  static String get baseUrl {
    if (kIsWeb) {
      return 'http://127.0.0.1:8000';
    } else if (Platform.isAndroid) {
      return 'http://10.0.2.2:8000';
    } else {
      return 'http://127.0.0.1:8000';
    }
  }

  // API Endpoints
  static const String login    = '/api/auth/login';
  static const String register = '/api/auth/register';
  static const String patients = '/api/patients';
  static const String symptoms = '/api/symptoms';
  static const String predict  = '/api/predict';

  // Keys
  static const String tokenKey   = 'auth_token';
  static const String userKey    = 'auth_user';
}
