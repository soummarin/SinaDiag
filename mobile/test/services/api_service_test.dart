import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:image_picker/image_picker.dart';
import 'package:sinadiag_mobile/config/app_config.dart';
import 'package:sinadiag_mobile/services/api_service.dart';

void main() {
  group('ApiService', () {
    test('login parses 2FA challenge without token', () async {
      final client = MockClient((req) async {
        expect(req.url.path, AppConfig.login);
        return http.Response(
          jsonEncode({
            'requires_2fa': true,
            'email': 'doc@univ.ma',
            'message': 'Code 2FA envoyé',
          }),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: client);
      final res = await api.login('doc@univ.ma', 'Secret123!');
      expect(res['requires_2fa'], isTrue);
      expect(res['token'], isNull);
    });

    test('createPatient sends POST /api/patients and returns PatientModel', () async {
      final client = MockClient((req) async {
        expect(req.method, 'POST');
        expect(req.url.path, AppConfig.patients);
        expect(req.headers['Authorization'], 'Bearer test-jwt');
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        expect(body['nom'], 'Benali');
        return http.Response(
          jsonEncode({
            'id': 'P099',
            'nom': 'Benali',
            'prenom': 'Amine',
            'age': 24,
            'type': 'etudiant',
            'statut': 'Actif',
          }),
          201,
        );
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: client);
      final patient = await api.createPatient(
        token: 'test-jwt',
        payload: {'nom': 'Benali', 'prenom': 'Amine', 'age': 24, 'type': 'etudiant'},
      );
      expect(patient.id, 'P099');
      expect(patient.fullName, 'Amine Benali');
    });

    test('createConsultation persists consultation via POST /api/consultations', () async {
      final client = MockClient((req) async {
        expect(req.method, 'POST');
        expect(req.url.path, AppConfig.consultations);
        final body = jsonDecode(req.body) as Map<String, dynamic>;
        expect(body['patient_id'], 'P001');
        expect(body['predicted_disease'], 'Bronchial Asthma');
        return http.Response(
          jsonEncode({
            'id': 'C010',
            'patient_id': 'P001',
            'patient_name': 'Sarah Martin',
            'symptoms': ['cough'],
            'predictions': [],
            'predicted_disease': 'Bronchial Asthma',
            'confidence': 88.5,
            'model_version': 'RF-v2.0',
            'notes': 'Suivi',
            'date': '2026-11-28T00:00:00Z',
          }),
          201,
        );
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: client);
      final record = await api.createConsultation(
        token: 'test-jwt',
        patientId: 'P001',
        patientName: 'Sarah Martin',
        symptoms: const ['cough'],
        predictions: const [],
        predictedDisease: 'Bronchial Asthma',
        confidence: 88.5,
        modelVersion: 'RF-v2.0',
        notes: 'Suivi',
      );
      expect(record.id, 'C010');
      expect(record.patientId, 'P001');
      expect(record.confidence, 88.5);
    });

    test('401 response triggers onUnauthorized callback when authenticated', () async {
      var unauthorizedCalled = false;
      final client = MockClient((_) async => http.Response(jsonEncode({'detail': 'Token expiré'}), 401));
      final api = ApiService(
        baseUrl: 'http://localhost:8000',
        client: client,
        onUnauthorized: () => unauthorizedCalled = true,
      );

      await expectLater(
        () => api.getPatients(token: 'expired-token'),
        throwsA(isA<ApiException>()),
      );
      expect(unauthorizedCalled, isTrue);
    });

    test('predictImage handles model_available=false without throwing', () async {
      final client = MockClient.streaming((req, _) async {
        expect(req.method, 'POST');
        expect(req.url.path, AppConfig.predictImage);
        final body = jsonEncode({
          'predictions': [],
          'model_version': 'SinaDiag-Vision-Unavailable',
          'is_simulated': true,
          'model_available': false,
          'image_info': {'format': 'png', 'size_bytes': 8},
          'disclaimer': 'Aucun modèle CNN déployé.',
        });
        return http.StreamedResponse(Stream.value(utf8.encode(body)), 200);
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: client);
      final xfile = XFile.fromData(
        Uint8List.fromList([137, 80, 78, 71, 13, 10, 26, 10]),
        name: 'radio.png',
        mimeType: 'image/png',
      );
      final res = await api.predictImage(xfile, token: 'test-jwt');
      expect(res['model_available'], isFalse);
      expect(res['predictions'], isEmpty);
    });

    test('updateNotificationPreferences returns updated boolean map', () async {
      final client = MockClient((req) async {
        expect(req.method, 'PUT');
        expect(req.url.path, AppConfig.preferences);
        return http.Response(
          jsonEncode({
            'message': 'Préférences mises à jour.',
            'notification_preferences': {
              'email_alerts': false,
              'result_notifications': true,
              'appointment_reminders': true,
              'product_updates': true,
            },
          }),
          200,
          headers: {'content-type': 'application/json; charset=utf-8'},
        );
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: client);
      final prefs = await api.updateNotificationPreferences(
        token: 'test-jwt',
        prefs: const {'email_alerts': false, 'product_updates': true},
      );
      expect(prefs['email_alerts'], isFalse);
      expect(prefs['product_updates'], isTrue);
    });

    test('extractSymptoms and predict parse NLP + XAI + RAG payload', () async {
      final client = MockClient((req) async {
        if (req.url.path == AppConfig.aiExtractSymptoms) {
          return http.Response(
            jsonEncode({
              'detected_symptoms': ['high_fever', 'cough'],
              'symptom_count': 2,
              'method': 'vocabulary+regex+spacy_lemma',
            }),
            200,
          );
        }
        if (req.url.path == AppConfig.predict) {
          return http.Response(
            jsonEncode({
              'predictions': [
                {'disease': 'Pneumonia', 'confidence': 88.2, 'rank': 1},
              ],
              'model_version': 'RF-v2.0',
              'active_symptoms': 2,
              'explanations': [
                {
                  'symptom': 'cough',
                  'label': 'Cough',
                  'delta_confidence': 41.0,
                  'global_importance': 2.8,
                  'impact': 'favorable',
                },
              ],
              'rag_context': {
                'disease': 'Pneumonia',
                'score': 1.0,
                'specialty': 'Pneumologie',
                'summary': 'Infection pulmonaire.',
                'recommended_exams': ['Radiographie thoracique'],
                'red_flags': ['SpO2 < 92%'],
              },
              'disclaimer': 'Aide à la décision.',
            }),
            200,
          );
        }
        return http.Response('{}', 404);
      });

      final api = ApiService(baseUrl: 'http://localhost:8000', client: client);
      final nlp = await api.extractSymptoms(token: 'jwt', text: 'fièvre et toux');
      expect(nlp['symptom_count'], 2);

      final diag = await api.predict(const ['high_fever', 'cough'], token: 'jwt');
      expect(diag.predictions.first.disease, 'Pneumonia');
      expect(diag.explanations.first.deltaConfidence, 41.0);
      expect(diag.ragContext?.specialty, 'Pneumologie');
    });
  });
}
