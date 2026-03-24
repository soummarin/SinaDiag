import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../providers/providers.dart';
import '../screens/auth/login_screen.dart';
import '../screens/home/main_shell.dart';
import '../screens/home/home_tab.dart';
import '../screens/history/history_tab.dart';
import '../screens/settings/settings_tab.dart';
import '../screens/diagnosis/diagnosis_screen.dart';
import '../screens/patients/patient_profile_screen.dart';
import '../screens/history/consultation_details_screen.dart';

final routerProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authProvider);

  return GoRouter(
    initialLocation: '/login',
    redirect: (context, state) {
      final isAuth    = authState.isAuthenticated;
      final isOnLogin = state.matchedLocation == '/login';
      if (!isAuth && !isOnLogin) return '/login';
      if (isAuth  && isOnLogin)  return '/home';
      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (_, __) => const LoginScreen(),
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
        builder: (_, __) => const DiagnosisScreen(),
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
