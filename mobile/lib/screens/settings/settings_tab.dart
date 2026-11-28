import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import '../../config/app_theme.dart';
import '../../models/models.dart';
import '../../providers/providers.dart';

class SettingsTab extends ConsumerStatefulWidget {
  const SettingsTab({super.key});

  @override
  ConsumerState<SettingsTab> createState() => _SettingsTabState();
}

class _SettingsTabState extends ConsumerState<SettingsTab> {
  void _showSnackBar(String message, {bool isError = false, Color? color}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: color ?? (isError ? AppTheme.error : AppTheme.success),
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  ImageProvider? _resolveAvatarImage(String? avatarUrl, String baseUrl) {
    if (avatarUrl == null || avatarUrl.isEmpty) return null;
    if (avatarUrl.startsWith('data:')) {
      try {
        final rawB64 = avatarUrl.split(',').last;
        return MemoryImage(base64Decode(rawB64));
      } catch (_) {
        return null;
      }
    }
    if (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://')) {
      return NetworkImage(avatarUrl);
    }
    final cleanBase = baseUrl.replaceAll(RegExp(r'/+$'), '');
    final cleanPath = avatarUrl.startsWith('/') ? avatarUrl : '/$avatarUrl';
    return NetworkImage('$cleanBase$cleanPath');
  }

  // ── Profile picture picker ────────────────────────────────────────────────
  Future<void> _pickAndUploadAvatar() async {
    final picker = ImagePicker();
    final XFile? picked = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 512,
      maxHeight: 512,
      imageQuality: 85,
    );
    if (picked == null) return;

    try {
      final bytes = await picked.readAsBytes();
      final b64 = base64Encode(bytes);
      final ext = picked.name.split('.').last.toLowerCase();
      final mime = ext == 'png' ? 'image/png' : (ext == 'webp' ? 'image/webp' : 'image/jpeg');
      final dataUrl = 'data:$mime;base64,$b64';

      await ref.read(authProvider.notifier).updateProfile(avatarDataUrl: dataUrl);
      _showSnackBar('Photo de profil mise à jour !');
    } catch (e) {
      _showSnackBar('Erreur upload photo: $e', isError: true);
    }
  }

  // ── Update notification preference ────────────────────────────────────────
  Future<void> _updateNotifPref(Map<String, bool> currentPrefs, String key, bool value) async {
    final updated = Map<String, bool>.from(currentPrefs)..[key] = value;
    try {
      await ref.read(authProvider.notifier).updateNotificationPreferences(updated);
    } catch (e) {
      _showSnackBar('Erreur préférences: $e', isError: true);
    }
  }

  // ── Toggle 2FA ────────────────────────────────────────────────────────────
  Future<void> _toggle2FA(bool enabled) async {
    try {
      await ref.read(authProvider.notifier).updateProfile(twoFaEnabled: enabled);
      _showSnackBar(enabled ? 'Authentification 2FA activée' : 'Authentification 2FA désactivée');
    } catch (e) {
      _showSnackBar('Erreur 2FA: $e', isError: true);
    }
  }

  // ── Edit profile dialog ───────────────────────────────────────────────────
  void _showEditProfile() {
    final user = ref.read(authProvider).user;
    final baseUrl = ref.read(baseUrlProvider);
    final firstNameCtrl = TextEditingController(text: user?.firstName ?? '');
    final lastNameCtrl = TextEditingController(text: user?.lastName ?? '');
    final roleCtrl = TextEditingController(text: user?.role ?? '');
    final avatarImage = _resolveAvatarImage(user?.avatarUrl, baseUrl);
    bool isLoading = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text('Modifier le profil', style: TextStyle(fontWeight: FontWeight.w800)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                GestureDetector(
                  onTap: () {
                    Navigator.pop(ctx);
                    _pickAndUploadAvatar();
                  },
                  child: Stack(
                    alignment: Alignment.bottomRight,
                    children: [
                      CircleAvatar(
                        radius: 36,
                        backgroundColor: AppTheme.border,
                        backgroundImage: avatarImage,
                        child: avatarImage == null
                            ? const Icon(Icons.person_rounded, color: AppTheme.textMuted, size: 36)
                            : null,
                      ),
                      Container(
                        padding: const EdgeInsets.all(4),
                        decoration: const BoxDecoration(color: AppTheme.primary, shape: BoxShape.circle),
                        child: const Icon(Icons.camera_alt_rounded, color: Colors.white, size: 14),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                TextField(
                  controller: firstNameCtrl,
                  decoration: const InputDecoration(labelText: 'Prénom', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: lastNameCtrl,
                  decoration: const InputDecoration(labelText: 'Nom', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: roleCtrl,
                  enabled: !(user?.isAdmin ?? false),
                  decoration: const InputDecoration(
                    labelText: 'Spécialité / Rôle',
                    border: OutlineInputBorder(),
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: isLoading ? null : () => Navigator.pop(ctx),
              child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
            ),
            ElevatedButton(
              onPressed: isLoading
                  ? null
                  : () async {
                      setDialogState(() => isLoading = true);
                      try {
                        await ref.read(authProvider.notifier).updateProfile(
                              firstName: firstNameCtrl.text.trim(),
                              lastName: lastNameCtrl.text.trim(),
                              role: !(user?.isAdmin ?? false) ? roleCtrl.text.trim() : null,
                            );
                        if (ctx.mounted) Navigator.pop(ctx);
                        _showSnackBar('Profil mis à jour !');
                      } catch (e) {
                        if (ctx.mounted) setDialogState(() => isLoading = false);
                        _showSnackBar('Erreur: $e', isError: true);
                      }
                    },
              style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary),
              child: isLoading
                  ? const SizedBox(
                      height: 18,
                      width: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Sauvegarder', style: TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }

  // ── Change password dialog ────────────────────────────────────────────────
  void _showChangePassword() {
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();
    bool isLoading = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text('Changer le mot de passe', style: TextStyle(fontWeight: FontWeight.w800)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: currentCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Mot de passe actuel',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: newCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Nouveau mot de passe',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: confirmCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Confirmer le nouveau',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: isLoading ? null : () => Navigator.pop(ctx),
              child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
            ),
            ElevatedButton(
              onPressed: isLoading
                  ? null
                  : () async {
                      if (newCtrl.text != confirmCtrl.text) {
                        _showSnackBar('Les mots de passe ne correspondent pas', isError: true);
                        return;
                      }
                      if (newCtrl.text.length < 8) {
                        _showSnackBar('Le mot de passe doit contenir au moins 8 caractères', isError: true);
                        return;
                      }
                      setDialogState(() => isLoading = true);
                      try {
                        await ref.read(authProvider.notifier).changePassword(
                              currentCtrl.text,
                              newCtrl.text,
                            );
                        if (ctx.mounted) Navigator.pop(ctx);
                        _showSnackBar('Mot de passe modifié avec succès');
                      } catch (e) {
                        if (ctx.mounted) setDialogState(() => isLoading = false);
                        _showSnackBar('Erreur: $e', isError: true);
                      }
                    },
              style: ElevatedButton.styleFrom(backgroundColor: AppTheme.accent),
              child: isLoading
                  ? const SizedBox(
                      height: 18,
                      width: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Text('Modifier', style: TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }

  // ── Language dialog ───────────────────────────────────────────────────────
  void _showLangDialog() {
    final current = ref.read(localeProvider);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Langue de l\'application', style: TextStyle(fontWeight: FontWeight.w800)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            for (final entry in const [
              ('fr', 'Français'),
              ('en', 'English'),
              ('ar', 'العربية'),
            ])
              RadioListTile<String>(
                value: entry.$1,
                groupValue: current,
                title: Text(entry.$2),
                activeColor: AppTheme.primary,
                onChanged: (val) {
                  if (val != null) {
                    ref.read(localeProvider.notifier).state = val;
                    Navigator.pop(ctx);
                  }
                },
              ),
          ],
        ),
      ),
    );
  }

  // ── Logout confirm ────────────────────────────────────────────────────────
  void _confirmLogout() {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Se déconnecter', style: TextStyle(fontWeight: FontWeight.w700)),
        content: const Text('Êtes-vous sûr de vouloir vous déconnecter ?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
          ),
          ElevatedButton(
            onPressed: () async {
              Navigator.pop(ctx);
              await ref.read(authProvider.notifier).logout();
              if (mounted) context.go('/login');
            },
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.error),
            child: const Text('Déconnecter', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  // ── Server URL dialog ─────────────────────────────────────────────────────
  void _showServerUrlDialog() {
    final baseUrl = ref.read(baseUrlProvider);
    final ctrl = TextEditingController(text: baseUrl);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('URL du Backend', style: TextStyle(fontWeight: FontWeight.w800)),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.url,
          decoration: InputDecoration(
            hintText: 'http://10.0.2.2:8000',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primary,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onPressed: () async {
              final nextUrl = ctrl.text.trim();
              if (nextUrl.isEmpty) return;
              await ref.read(baseUrlProvider.notifier).setBaseUrl(nextUrl);
              ref.invalidate(modelInfoProvider);
              ref.invalidate(symptomsProvider);
              if (ctx.mounted) Navigator.pop(ctx);
              _showSnackBar('URL mise à jour : $nextUrl', color: AppTheme.primary);
            },
            child: const Text('Sauvegarder', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).user;
    final isDark = ref.watch(themeModeProvider);
    final locale = ref.watch(localeProvider);
    final modelInfoAsync = ref.watch(modelInfoProvider);
    final baseUrl = ref.watch(baseUrlProvider);
    final notifPrefs = user?.notificationPreferences ?? const {};
    final avatarImage = _resolveAvatarImage(user?.avatarUrl, baseUrl);
    final langLabel = locale == 'en' ? 'English' : (locale == 'ar' ? 'العربية' : 'Français');

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: CustomScrollView(
        slivers: [
          // ── Header ────────────────────────────────────────────────────────
          SliverToBoxAdapter(
            child: Container(
              decoration: const BoxDecoration(
                gradient: AppTheme.bgGradient,
                borderRadius: BorderRadius.only(
                  bottomLeft: Radius.circular(32),
                  bottomRight: Radius.circular(32),
                ),
              ),
              padding: EdgeInsets.fromLTRB(
                24,
                MediaQuery.of(context).padding.top + 20,
                24,
                32,
              ),
              child: Row(
                children: [
                  GestureDetector(
                    onTap: _pickAndUploadAvatar,
                    child: Stack(
                      alignment: Alignment.bottomRight,
                      children: [
                        Container(
                          width: 68,
                          height: 68,
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.2),
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: Colors.white.withValues(alpha: 0.4), width: 2),
                          ),
                          child: ClipRRect(
                            borderRadius: BorderRadius.circular(18),
                            child: avatarImage != null
                                ? Image(image: avatarImage, fit: BoxFit.cover)
                                : Image.asset('assets/images/logo.jpg', fit: BoxFit.cover),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.all(4),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.9),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(Icons.camera_alt_rounded, color: AppTheme.primary, size: 12),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          user?.fullName ?? 'Médecin',
                          style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800),
                          overflow: TextOverflow.ellipsis,
                        ),
                        Text(
                          user?.role ?? 'Médecin',
                          style: const TextStyle(color: Colors.white70, fontSize: 13),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          user?.email ?? '',
                          style: const TextStyle(color: Colors.white60, fontSize: 12),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ).animate().fadeIn(),
          ),

          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 100),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                // ── Préférences ───────────────────────────────────────────
                const _SectionTitle('Préférences'),
                const SizedBox(height: 8),
                _SettingCard(children: [
                  _SwitchTile(
                    icon: isDark ? Icons.dark_mode_rounded : Icons.light_mode_rounded,
                    iconColor: AppTheme.warning,
                    label: 'Mode sombre',
                    value: isDark,
                    onChanged: (v) => ref.read(themeModeProvider.notifier).state = v,
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.language_rounded,
                    iconColor: AppTheme.primary,
                    label: 'Langue',
                    trailing: langLabel,
                    onTap: _showLangDialog,
                  ),
                ]),

                const SizedBox(height: 20),

                // ── Notifications ─────────────────────────────────────────
                const _SectionTitle('Notifications'),
                const SizedBox(height: 8),
                _SettingCard(children: [
                  _SwitchTile(
                    icon: Icons.email_outlined,
                    iconColor: AppTheme.primary,
                    label: 'Alertes par e-mail',
                    value: notifPrefs['email_alerts'] ?? true,
                    onChanged: (v) => _updateNotifPref(notifPrefs, 'email_alerts', v),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SwitchTile(
                    icon: Icons.notifications_rounded,
                    iconColor: AppTheme.accent,
                    label: 'Résultats & Consultations',
                    value: notifPrefs['result_notifications'] ?? true,
                    onChanged: (v) => _updateNotifPref(notifPrefs, 'result_notifications', v),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SwitchTile(
                    icon: Icons.alarm_rounded,
                    iconColor: AppTheme.warning,
                    label: 'Rappels rendez-vous',
                    value: notifPrefs['appointment_reminders'] ?? true,
                    onChanged: (v) => _updateNotifPref(notifPrefs, 'appointment_reminders', v),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SwitchTile(
                    icon: Icons.campaign_rounded,
                    iconColor: AppTheme.success,
                    label: 'Nouveautés SinaDiag',
                    value: notifPrefs['product_updates'] ?? false,
                    onChanged: (v) => _updateNotifPref(notifPrefs, 'product_updates', v),
                  ),
                ]),

                const SizedBox(height: 20),

                // ── Modèle IA ─────────────────────────────────────────────
                const _SectionTitle('Modèle IA & Serveur'),
                const SizedBox(height: 8),
                modelInfoAsync.when(
                  loading: () => const Center(child: CircularProgressIndicator()),
                  error: (e, _) => _SettingCard(children: [
                    _SettingTile(
                      icon: Icons.storage_rounded,
                      iconColor: AppTheme.error,
                      label: 'Modèle IA',
                      trailing: 'Hors ligne',
                      onTap: () => ref.invalidate(modelInfoProvider),
                    ),
                    const Divider(color: AppTheme.border, height: 1, indent: 56),
                    _SettingTile(
                      icon: Icons.link_rounded,
                      iconColor: AppTheme.primary,
                      label: 'URL du serveur',
                      trailing: baseUrl.replaceFirst(RegExp(r'^https?://'), ''),
                      onTap: _showServerUrlDialog,
                    ),
                  ]),
                  data: (info) => _SettingCard(children: [
                    _SettingTile(
                      icon: Icons.psychology_rounded,
                      iconColor: AppTheme.success,
                      label: 'Version du modèle',
                      trailing: info.modelVersion,
                      onTap: () => _showModelDialog(info),
                    ),
                    const Divider(color: AppTheme.border, height: 1, indent: 56),
                    _SettingTile(
                      icon: Icons.remove_red_eye_rounded,
                      iconColor: info.visionModelReady ? AppTheme.success : AppTheme.error,
                      label: 'Vision CNN',
                      trailing: info.visionModelReady ? 'Disponible' : 'Non disponible',
                      onTap: () => _showModelDialog(info),
                    ),
                    const Divider(color: AppTheme.border, height: 1, indent: 56),
                    _SettingTile(
                      icon: Icons.link_rounded,
                      iconColor: AppTheme.primary,
                      label: 'URL du serveur',
                      trailing: baseUrl.replaceFirst(RegExp(r'^https?://'), ''),
                      onTap: _showServerUrlDialog,
                    ),
                  ]),
                ),

                const SizedBox(height: 20),

                // ── Compte ────────────────────────────────────────────────
                const _SectionTitle('Compte & Sécurité'),
                const SizedBox(height: 8),
                _SettingCard(children: [
                  _SettingTile(
                    icon: Icons.person_rounded,
                    iconColor: AppTheme.primary,
                    label: 'Modifier le profil',
                    onTap: _showEditProfile,
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SwitchTile(
                    icon: Icons.security_rounded,
                    iconColor: AppTheme.success,
                    label: 'Authentification 2FA (e-mail)',
                    value: user?.twoFaEnabled ?? false,
                    onChanged: _toggle2FA,
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.lock_rounded,
                    iconColor: AppTheme.accent,
                    label: 'Changer le mot de passe',
                    onTap: _showChangePassword,
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.privacy_tip_rounded,
                    iconColor: AppTheme.textSecond,
                    label: 'Politique de confidentialité',
                    onTap: () => _showPrivacyPolicy(context),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.info_outline_rounded,
                    iconColor: AppTheme.textSecond,
                    label: 'À propos de SinaDiag',
                    trailing: 'v2.0.0',
                    onTap: () => _showAboutApp(context),
                  ),
                ]),

                const SizedBox(height: 24),

                // ── Logout ────────────────────────────────────────────────
                GestureDetector(
                  onTap: _confirmLogout,
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    decoration: BoxDecoration(
                      color: AppTheme.error.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppTheme.error.withValues(alpha: 0.3)),
                    ),
                    child: const Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.logout_rounded, color: AppTheme.error, size: 20),
                        SizedBox(width: 10),
                        Text(
                          'Se déconnecter',
                          style: TextStyle(color: AppTheme.error, fontWeight: FontWeight.w700, fontSize: 15),
                        ),
                      ],
                    ),
                  ),
                ),
              ]),
            ),
          ),
        ],
      ),
    );
  }

  // ── Model info dialog ─────────────────────────────────────────────────────
  void _showModelDialog(ModelInfoModel info) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Informations du Modèle IA', style: TextStyle(fontWeight: FontWeight.w800)),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              _InfoRow('Version', info.modelVersion),
              _InfoRow('Symptômes', '${info.symptomCount}'),
              _InfoRow('Pathologies', '${info.diseaseCount}'),
              if (info.deduplicatedCvAccuracy != null)
                _InfoRow('Précision CV (5-fold)', '${info.deduplicatedCvAccuracy!.toStringAsFixed(1)}%'),
              if (info.macroF1 != null)
                _InfoRow('Macro F1', '${info.macroF1!.toStringAsFixed(1)}%'),
              const SizedBox(height: 8),
              const Divider(),
              const SizedBox(height: 8),
              _InfoRow('Vision CNN', info.visionModelReady ? 'Disponible' : 'Non disponible'),
              if (info.visionClasses.isNotEmpty)
                _InfoRow('Classes Vision', info.visionClasses.take(5).join(', ')),
              const SizedBox(height: 12),
              const Text(
                'Les suggestions de l\'IA sont un support décisionnel. Elles ne remplacent pas le jugement clinique.',
                style: TextStyle(fontSize: 11, color: AppTheme.textMuted, fontStyle: FontStyle.italic),
              ),
            ],
          ),
        ),
        actions: [
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: AppTheme.primary,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
            ),
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Compris', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  void _showPrivacyPolicy(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Politique de confidentialité',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        content: const SingleChildScrollView(
          child: Text(
            'Toutes les données médicales traitées sont soumises au secret professionnel. '
            'Les requêtes envoyées vers le backend SinaDiag contiennent uniquement '
            'les données strictement nécessaires à l\'analyse demandée. '
            'Aucune donnée personnelle identifiable n\'est partagée avec des tiers.',
            style: TextStyle(color: AppTheme.textSecond, height: 1.5),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Fermer')),
        ],
      ),
    );
  }

  void _showAboutApp(BuildContext context) {
    showAboutDialog(
      context: context,
      applicationName: 'SinaDiag Medical',
      applicationVersion: '2.0.0',
      applicationIcon: const Icon(Icons.medical_services_rounded, color: AppTheme.primary, size: 40),
      applicationLegalese: '© 2026 SinaDiag.\nTous droits réservés.',
      children: [
        const SizedBox(height: 16),
        const Text(
          'SinaDiag est un assistant de pré-diagnostic IA conçu pour soulager la '
          'charge cognitive des médecins et améliorer la qualité des soins.',
          style: TextStyle(color: AppTheme.textSecond, height: 1.4),
        ),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow(this.label, this.value);

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 140,
              child: Text(label, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13)),
            ),
            Expanded(
              child: Text(value, style: const TextStyle(color: AppTheme.textSecond, fontSize: 13)),
            ),
          ],
        ),
      );
}

class _SectionTitle extends StatelessWidget {
  final String title;
  const _SectionTitle(this.title);

  @override
  Widget build(BuildContext context) => Text(
        title,
        style: const TextStyle(
          fontSize: 13,
          fontWeight: FontWeight.w600,
          color: AppTheme.textMuted,
          letterSpacing: 0.5,
        ),
      );
}

class _SettingCard extends StatelessWidget {
  final List<Widget> children;
  const _SettingCard({required this.children});

  @override
  Widget build(BuildContext context) => Container(
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppTheme.border),
          boxShadow: AppTheme.cardShadow,
        ),
        child: Column(children: children),
      );
}

class _SettingTile extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final String label;
  final String? trailing;
  final VoidCallback onTap;

  const _SettingTile({
    required this.icon,
    required this.iconColor,
    required this.label,
    this.trailing,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => ListTile(
        leading: Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: iconColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: iconColor, size: 18),
        ),
        title: Text(
          label,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w500,
            color: Theme.of(context).textTheme.bodyLarge?.color,
          ),
        ),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (trailing != null)
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 130),
                child: Text(
                  trailing!,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(color: AppTheme.textMuted, fontSize: 13),
                ),
              ),
            const SizedBox(width: 4),
            const Icon(Icons.chevron_right_rounded, color: AppTheme.textMuted, size: 20),
          ],
        ),
        onTap: onTap,
      );
}

class _SwitchTile extends StatelessWidget {
  final IconData icon;
  final Color iconColor;
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  const _SwitchTile({
    required this.icon,
    required this.iconColor,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) => SwitchListTile(
        secondary: Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: iconColor.withValues(alpha: 0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: iconColor, size: 18),
        ),
        title: Text(
          label,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w500,
            color: Theme.of(context).textTheme.bodyLarge?.color,
          ),
        ),
        value: value,
        activeColor: AppTheme.primary,
        onChanged: onChanged,
      );
}
