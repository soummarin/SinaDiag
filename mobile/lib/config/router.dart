import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../providers/providers.dart';
import '../screens/auth/login_screen.dart';
import '../screens/auth/register_screen.dart';
import '../screens/auth/forgot_password_screen.dart';
import '../screens/home/main_shell.dart';
import '../screens/home/home_tab.dart';
import '../screens/history/history_tab.dart';
import '../screens/settings/settings_tab.dart';
import '../screens/diagnosis/diagnosis_screen.dart';
import '../screens/patients/patient_profile_screen.dart';
import '../screens/history/consultation_details_screen.dart';
import '../screens/scanner/scanner_screen.dart';
import '../screens/clinical/examens_screen.dart';
import '../screens/clinical/ordonnances_screen.dart';
import '../screens/clinical/rendezvous_screen.dart';
import '../screens/assistant/assistant_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authProvider);

  return GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      // Don't redirect while checking token validity
      if (authState.isInitializing) return null;
      final isAuth = authState.isAuthenticated;
      final publicRoutes = ['/login', '/register', '/forgot-password'];
      final isPublic = publicRoutes.contains(state.matchedLocation);
      if (!isAuth && !isPublic) return '/login';
      if (isAuth && isPublic) return '/home';
      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (_, __) => const LoginScreen(),
      ),
      GoRoute(
        path: '/register',
        builder: (_, __) => const RegisterScreen(),
      ),
      GoRoute(
        path: '/forgot-password',
        builder: (_, __) => const ForgotPasswordScreen(),
      ),
      ShellRoute(
        builder: (context, state, child) => MainShell(child: child),
        routes: [
          GoRoute(path: '/home',     builder: (_, __) => const HomeTab()),
          GoRoute(path: '/history',  builder: (_, __) => const HistoryTab()),
          GoRoute(path: '/settings', builder: (_, __) => const SettingsTab()),
        ],
      ),
      GoRoute(
        path: '/diagnosis',
        builder: (context, state) {
          final patientId = state.uri.queryParameters['patientId'];
          return DiagnosisScreen(initialPatientId: patientId);
        },
      ),
      GoRoute(
        path: '/scanner',
        builder: (_, __) => const ScannerScreen(),
      ),
      GoRoute(
        path: '/assistant',
        builder: (_, __) => const AssistantScreen(),
      ),
      GoRoute(
        path: '/examens',
        builder: (_, __) => const ExamensScreen(),
      ),
      GoRoute(
        path: '/ordonnances',
        builder: (_, __) => const OrdonnancesScreen(),
      ),
      GoRoute(
        path: '/rendez-vous',
        builder: (_, __) => const RendezVousScreen(),
      ),
      GoRoute(
        path: '/patient/:id',
        builder: (context, state) {
          final id = state.pathParameters['id']!;
          return PatientProfileScreen(patientId: id);
        },
      ),
      GoRoute(
        path: '/consultation/:id',
        builder: (context, state) {
          final id = state.pathParameters['id']!;
          return ConsultationDetailsScreen(consultationId: id);
        },
      ),
    ],
  );
});
