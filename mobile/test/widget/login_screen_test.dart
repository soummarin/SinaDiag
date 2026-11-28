import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:sinadiag_mobile/config/app_config.dart';
import 'package:sinadiag_mobile/providers/providers.dart';
import 'package:sinadiag_mobile/screens/auth/login_screen.dart';
import 'package:sinadiag_mobile/services/api_service.dart';
import 'package:sinadiag_mobile/services/token_storage.dart';

void main() {
  testWidgets('LoginScreen validates empty fields and displays 2FA step on challenge', (tester) async {
    final mockClient = MockClient((req) async {
      if (req.url.path == AppConfig.login) {
        return http.Response(
          jsonEncode({
            'requires_2fa': true,
            'email': 'medecin@sinadiag.ma',
          }),
          200,
        );
      }
      return http.Response('{}', 200);
    });

    final api = ApiService(baseUrl: 'http://localhost:8000', client: mockClient);
    final storage = MemoryTokenStorage();

    await tester.binding.setSurfaceSize(const Size(430, 932));
    addTearDown(() => tester.binding.setSurfaceSize(null));

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          apiServiceProvider.overrideWithValue(api),
          tokenStorageProvider.overrideWithValue(storage),
          authProvider.overrideWith((ref) => AuthNotifier(() => api, null, storage)),
        ],
        child: const MaterialApp(home: LoginScreen()),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Connexion'), findsOneWidget);
    expect(find.text('Se connecter'), findsOneWidget);

    await tester.tap(find.text('Se connecter'));
    await tester.pumpAndSettle();
    expect(find.text('Email requis'), findsOneWidget);
    expect(find.text('Mot de passe requis'), findsOneWidget);

    await tester.enterText(find.byType(TextFormField).at(0), 'medecin@sinadiag.ma');
    await tester.enterText(find.byType(TextFormField).at(1), 'Password123!');
    await tester.ensureVisible(find.text('Se connecter'));
    await tester.tap(find.text('Se connecter'));
    await tester.pumpAndSettle();

    expect(find.text('Code 2FA requis'), findsOneWidget);
    expect(find.text('Valider le code'), findsOneWidget);
  });
}
