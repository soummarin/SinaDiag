import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import '../../providers/providers.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _emailCtrl = TextEditingController();
  final _codeCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  int _step = 0; // 0 = email, 1 = verify code, 2 = new password
  bool _loading = false;

  @override
  void dispose() {
    _emailCtrl.dispose();
    _codeCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendCode() async {
    final email = _emailCtrl.text.trim();
    if (!email.contains('@')) {
      _snack('Adresse e-mail invalide.', isError: true);
      return;
    }
    setState(() => _loading = true);
    try {
      await ref.read(apiServiceProvider).forgotPassword(email);
      if (mounted) {
        setState(() => _step = 1);
        _snack('Si un compte correspond, un code a été envoyé.');
      }
    } catch (e) {
      if (mounted) _snack(e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _verifyCode() async {
    final code = _codeCtrl.text.trim();
    if (code.length < 4) {
      _snack('Veuillez saisir le code reçu.', isError: true);
      return;
    }
    setState(() => _loading = true);
    try {
      await ref.read(apiServiceProvider).verifyResetCode(_emailCtrl.text.trim(), code);
      if (mounted) setState(() => _step = 2);
    } catch (e) {
      if (mounted) _snack(e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resetPassword() async {
    final pass = _passCtrl.text;
    if (pass.length < 8) {
      _snack('Le nouveau mot de passe doit contenir au moins 8 caractères.', isError: true);
      return;
    }
    setState(() => _loading = true);
    try {
      await ref
          .read(apiServiceProvider)
          .resetPassword(_emailCtrl.text.trim(), _codeCtrl.text.trim(), pass);
      if (mounted) {
        _snack('Mot de passe réinitialisé. Vous pouvez vous connecter.');
        context.go('/login');
      }
    } catch (e) {
      if (mounted) _snack(e.toString(), isError: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _snack(String msg, {bool isError = false}) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: isError ? AppTheme.error : AppTheme.success,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Récupération de compte')),
      body: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _step == 0
                  ? 'Étape 1/3 — Votre adresse e-mail'
                  : _step == 1
                      ? 'Étape 2/3 — Code de vérification'
                      : 'Étape 3/3 — Nouveau mot de passe',
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 16),
            if (_step == 0) ...[
              TextField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Adresse e-mail', prefixIcon: Icon(Icons.email_outlined)),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _loading ? null : _sendCode,
                  child: _loading
                      ? const CircularProgressIndicator(color: Colors.white)
                      : const Text('Envoyer le code'),
                ),
              ),
            ] else if (_step == 1) ...[
              TextField(
                controller: _codeCtrl,
                keyboardType: TextInputType.number,
                maxLength: 6,
                decoration: const InputDecoration(labelText: 'Code à 6 chiffres', prefixIcon: Icon(Icons.pin_outlined)),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _loading ? null : _verifyCode,
                  child: _loading
                      ? const CircularProgressIndicator(color: Colors.white)
                      : const Text('Vérifier le code'),
                ),
              ),
            ] else ...[
              TextField(
                controller: _passCtrl,
                obscureText: true,
                decoration: const InputDecoration(labelText: 'Nouveau mot de passe (8+ car.)', prefixIcon: Icon(Icons.lock_reset)),
              ),
              const SizedBox(height: 20),
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _loading ? null : _resetPassword,
                  child: _loading
                      ? const CircularProgressIndicator(color: Colors.white)
                      : const Text('Réinitialiser le mot de passe'),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
