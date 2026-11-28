import 'dart:convert';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sinadiag_mobile/config/app_config.dart';
import 'package:sinadiag_mobile/providers/providers.dart';
import 'package:sinadiag_mobile/services/api_service.dart';
import 'package:sinadiag_mobile/services/token_storage.dart';

void main() {
  group('AuthNotifier & PatientsNotifier', () {
    test('login with 2FA enters pending state then verifies code to authenticate', () async {
      final storage = MemoryTokenStorage();
      final mockClient = MockClient((req) async {
        if (req.url.path == AppConfig.login) {
          return http.Response(
            jsonEncode({
              'requires_2fa': true,
              'email': 'dr.test@sinadiag.ma',
            }),
            200,
          );
        }
        if (req.url.path == AppConfig.verify2fa) {
          return http.Response(
            jsonEncode({
              'token': 'jwt-2fa-ok',
              'user': {
                'id': 'U010',
                'firstName': 'Karim',
                'lastName': 'Ziani',
                'full_name': 'Karim Ziani',
                'email': 'dr.test@sinadiag.ma',
                'role': 'Cardiologie',
                'is_admin': false,
                'is_active': true,
                'two_fa_enabled': true,
              },
            }),
            200,
          );
        }
        if (req.url.path == AppConfig.logout) {
          return http.Response(jsonEncode({'message': 'ok'}), 200);
        }
        return http.Response('{}', 404);
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: mockClient);
      final notifier = AuthNotifier(() => api, null, storage);

      final step1 = await notifier.login('dr.test@sinadiag.ma', 'Pass1234!');
      expect(step1, LoginResult.requires2fa);
      expect(notifier.state.requires2fa, isTrue);
      expect(notifier.state.isAuthenticated, isFalse);
      expect(await storage.readToken(), isNull);

      final step2 = await notifier.verifyTwoFa('123456');
      expect(step2, isTrue);
      expect(notifier.state.isAuthenticated, isTrue);
      expect(notifier.state.user?.email, 'dr.test@sinadiag.ma');
      expect(await storage.readToken(), 'jwt-2fa-ok');

      await notifier.logout();
      expect(notifier.state.isAuthenticated, isFalse);
      expect(await storage.readToken(), isNull);
    });

    test('PatientsNotifier persists createPatient to API and prepends result', () async {
      final mockClient = MockClient((req) async {
        if (req.method == 'GET' && req.url.path == AppConfig.patients) {
          return http.Response(jsonEncode([]), 200);
        }
        if (req.method == 'POST' && req.url.path == AppConfig.patients) {
          return http.Response(
            jsonEncode({
              'id': 'P123',
              'nom': 'Alami',
              'prenom': 'Nadia',
              'type': 'etudiant',
              'statut': 'Actif',
            }),
            201,
          );
        }
        return http.Response('{}', 404);
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: mockClient);
      final patientsNotifier = PatientsNotifier(api, 'valid-jwt');
      await Future<void>.delayed(Duration.zero);

      final created = await patientsNotifier.createPatient({
        'nom': 'Alami',
        'prenom': 'Nadia',
        'type': 'etudiant',
      });
      expect(created.id, 'P123');
      expect(patientsNotifier.state, isA<AsyncData>());
      expect(patientsNotifier.state.value?.length, 1);
      expect(patientsNotifier.state.value?.first.nom, 'Alami');
    });
  });
}
