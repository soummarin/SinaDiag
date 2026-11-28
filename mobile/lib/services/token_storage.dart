import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Abstraction for JWT token persistence.
/// Uses OS Keychain / Keystore via FlutterSecureStorage in production
/// and allows deterministic in-memory overrides during automated tests.
abstract class TokenStorage {
  Future<String?> readToken();
  Future<void> writeToken(String token);
  Future<void> deleteToken();
}

class SecureTokenStorage implements TokenStorage {
  static const String _key = 'sinadiag_auth_token';
  final FlutterSecureStorage _storage;

  SecureTokenStorage({FlutterSecureStorage? storage})
      : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
            );

  @override
  Future<String?> readToken() async {
    try {
      return await _storage.read(key: _key);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> writeToken(String token) async {
    try {
      await _storage.write(key: _key, value: token);
    } catch (_) {
      // Ignore platform channel errors in headless environments
    }
  }

  @override
  Future<void> deleteToken() async {
    try {
      await _storage.delete(key: _key);
    } catch (_) {
      // Ignore
    }
  }
}

class MemoryTokenStorage implements TokenStorage {
  String? _token;

  MemoryTokenStorage([this._token]);

  @override
  Future<String?> readToken() async => _token;

  @override
  Future<void> writeToken(String token) async {
    _token = token;
  }

  @override
  Future<void> deleteToken() async {
    _token = null;
  }
}
