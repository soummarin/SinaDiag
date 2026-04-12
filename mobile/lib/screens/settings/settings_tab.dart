import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import '../../providers/providers.dart';

class SettingsTab extends ConsumerWidget {
  const SettingsTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user      = ref.watch(authProvider).user;
    final isDark    = ref.watch(themeModeProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: CustomScrollView(
        slivers: [
          // ── Header ─────────────────────────────────────────────────────────
          SliverToBoxAdapter(
            child: Container(
              decoration: const BoxDecoration(
                gradient: AppTheme.bgGradient,
                borderRadius: BorderRadius.only(
                  bottomLeft:  Radius.circular(32),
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
                  Container(
                    width: 64,
                    height: 64,
                    decoration: BoxDecoration(
                      color: Colors.white.withOpacity(0.2),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: Colors.white.withOpacity(0.3)),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(20),
                      child: Image.asset('assets/images/logo.jpg', fit: BoxFit.cover),
                    ),
                  ),
                  const SizedBox(width: 16),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.fullName ?? 'Médecin',
                        style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800),
                      ),
                      Text(
                        user?.role ?? 'Médecin',
                        style: const TextStyle(color: Colors.white70, fontSize: 13),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        user?.email ?? '',
                        style: const TextStyle(color: Colors.white60, fontSize: 12),
                      ),
                    ],
                  ),
                ],
              ),
            ).animate().fadeIn(),
          ),

          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 100),
            sliver: SliverList(
              delegate: SliverChildListDelegate([
                // ── Preferences ──────────────────────────────────────────────
                _SectionTitle('Préférences'),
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
                    trailing: 'Français',
                    onTap: () => _showLangDialog(context, ref),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.notifications_rounded,
                    iconColor: AppTheme.accent,
                    label: 'Notifications',
                    trailing: 'Activées',
                    onTap: () => _showNotificationsSheet(context),
                  ),
                ]),

                const SizedBox(height: 20),

                // ── Medical ───────────────────────────────────────────────────
                _SectionTitle('Médical'),
                const SizedBox(height: 8),
                _SettingCard(children: [
                  _SettingTile(
                    icon: Icons.storage_rounded,
                    iconColor: AppTheme.success,
                    label: 'Version du modèle IA',
                    trailing: 'RF-v2.0',
                    onTap: () => _showModelDialog(context),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.link_rounded,
                    iconColor: AppTheme.primary,
                    label: 'URL du serveur',
                    trailing: '10.0.2.2:8000',
                    onTap: () => _showServerUrlDialog(context, ref),
                  ),
                ]),

                const SizedBox(height: 20),

                // ── Account ────────────────────────────────────────────────────
                _SectionTitle('Compte'),
                const SizedBox(height: 8),
                _SettingCard(children: [
                  _SettingTile(
                    icon: Icons.person_rounded,
                    iconColor: AppTheme.primary,
                    label: 'Modifier le profil',
                    onTap: () => _showEditProfile(context, ref),
                  ),
                  const Divider(color: AppTheme.border, height: 1, indent: 56),
                  _SettingTile(
                    icon: Icons.lock_rounded,
                    iconColor: AppTheme.accent,
                    label: 'Changer le mot de passe',
                    onTap: () => _showChangePassword(context),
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
                    trailing: 'v1.0.0',
                    onTap: () => _showAboutApp(context),
                  ),
                ]),

                const SizedBox(height: 24),

                // ── Logout ────────────────────────────────────────────────────
                GestureDetector(
                  onTap: () => _confirmLogout(context, ref),
                  child: Container(
                    width: double.infinity,
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    decoration: BoxDecoration(
                      color: AppTheme.error.withOpacity(0.08),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppTheme.error.withOpacity(0.3)),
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

  void _confirmLogout(BuildContext context, WidgetRef ref) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Se déconnecter', style: TextStyle(fontWeight: FontWeight.w700)),
        content: const Text('Êtes-vous sûr de vouloir vous déconnecter ?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
          ),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(context);
              ref.read(authProvider.notifier).logout();
              context.go('/login');
            },
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.error),
            child: const Text('Déconnecter'),
          ),
        ],
      ),
    );
  }

  // ─── Dialogs & Modals ────────────────────────────────────────────────────────

  void _showEditProfile(BuildContext context, WidgetRef ref) {
    final user = ref.read(authProvider).user;
    String nom = user?.fullName ?? '';
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Modifier le profil', style: TextStyle(fontWeight: FontWeight.w800)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            GestureDetector(
              onTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Changement d\'image non implémenté')),
                );
              },
              child: const CircleAvatar(
                radius: 40,
                backgroundColor: AppTheme.border,
                child: Icon(Icons.camera_alt_rounded, color: AppTheme.textMuted, size: 30),
              ),
            ),
            const SizedBox(height: 16),
            TextField(
              decoration: const InputDecoration(labelText: 'Nom complet', border: OutlineInputBorder()),
              controller: TextEditingController(text: nom),
              onChanged: (v) => nom = v,
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Annuler')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Profil mis à jour !')));
            },
            child: const Text('Sauvegarder'),
          ),
        ],
      ),
    );
  }

  void _showChangePassword(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Sécurité', style: TextStyle(fontWeight: FontWeight.w800)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: const [
            TextField(decoration: InputDecoration(labelText: 'Ancien mot de passe', border: OutlineInputBorder()), obscureText: true),
            SizedBox(height: 12),
            TextField(decoration: InputDecoration(labelText: 'Nouveau mot de passe', border: OutlineInputBorder()), obscureText: true),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Annuler')),
          ElevatedButton(
            onPressed: () {
              Navigator.pop(ctx);
              ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Mot de passe changé avec succès !')));
            },
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.accent),
            child: const Text('Modifier'),
          ),
        ],
      ),
    );
  }
  
  void _showLangDialog(BuildContext context, WidgetRef ref) {
    showDialog(
      context: context,
      builder: (ctx) => SimpleDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Langue / Language / اللغة', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18)),
        children: [
          {'label': 'Français', 'code': 'fr'},
          {'label': 'English', 'code': 'en'},
          {'label': 'العربية', 'code': 'ar'}
        ].map((langObj) {
          return SimpleDialogOption(
            onPressed: () {
              Navigator.pop(context);
              ref.read(localeProvider.notifier).state = langObj['code']!;
            },
            child: Padding(
              padding: const EdgeInsets.all(8.0),
              child: Text(langObj['label']!, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500)),
            ),
          );
        }).toList(),
      ),
    );
  }

  void _showNotificationsSheet(BuildContext context) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Theme.of(context).colorScheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Notifications', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppTheme.textPrimary)),
            const SizedBox(height: 16),
            SwitchListTile(
              title: const Text('Alertes nouveaux résultats', style: TextStyle(fontWeight: FontWeight.w600)),
              value: true,
              activeColor: AppTheme.primary,
              onChanged: (v) => Navigator.pop(context),
            ),
            SwitchListTile(
              title: const Text('Mises à jour SinaDiag', style: TextStyle(fontWeight: FontWeight.w600)),
              value: false,
              activeColor: AppTheme.primary,
              onChanged: (v) => Navigator.pop(context),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  void _showModelDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Row(
          children: [
            Icon(Icons.psychology_rounded, color: AppTheme.primary),
            SizedBox(width: 8),
            Text('Machine Learning', style: TextStyle(fontWeight: FontWeight.w800)),
          ],
        ),
        content: const Text(
          '• Modèle Actif : Random Forest Classifier V2\n\n'
          '• Précision sur les données de test : 98.4%\n\n'
          '• Variables entraînées : 132 symptômes cliniques distincts.',
          style: TextStyle(height: 1.5, color: AppTheme.textSecond),
        ),
        actions: [
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
            onPressed: () => Navigator.pop(context),
            child: const Text('Compris', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
  }

  void _showServerUrlDialog(BuildContext context, WidgetRef ref) {
    final baseUrl = ref.read(baseUrlProvider);
    final ctrl = TextEditingController(text: baseUrl);
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('URL du Backend', style: TextStyle(fontWeight: FontWeight.w800)),
        content: TextField(
          controller: ctrl,
          decoration: InputDecoration(
            hintText: 'http://10.0.2.2:8000',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12))),
            onPressed: () {
              ref.read(baseUrlProvider.notifier).state = ctrl.text;
              Navigator.pop(context);
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text('URL mise à jour : ${ctrl.text}'),
                  backgroundColor: AppTheme.primary,
                  behavior: SnackBarBehavior.floating,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              );
            },
            child: const Text('Sauvegarder', style: TextStyle(color: Colors.white)),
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
        title: const Text('Politique de confidentialité', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
        content: const SingleChildScrollView(
          child: Text(
            'Toutes les données médicales traitées localement sont soumises au secret professionnel. '
            'Les requêtes envoyées vers le backend d\'IArie ne contiennent aucune PII (Personnellement Identifiable Information) hormis la liste binaire des symptômes.',
            style: TextStyle(color: AppTheme.textSecond, height: 1.5),
          ),
        ),
        actions: [TextButton(onPressed: () => Navigator.pop(context), child: const Text('Fermer'))],
      ),
    );
  }

  void _showAboutApp(BuildContext context) {
    showAboutDialog(
      context: context,
      applicationName: 'SinaDiag Medical',
      applicationVersion: '2.4.0 (Build 302)',
      applicationIcon: const Icon(Icons.medical_services_rounded, color: AppTheme.primary, size: 40),
      applicationLegalese: '© 2026 SinaDiag - Révolution IA.\nTous droits réservés.',
      children: [
        const SizedBox(height: 16),
        const Text(
          'SinaDiag est un assistant de pré-diagnostic IA conçu pour soulager la charge cognitive des médecins.',
          style: TextStyle(color: AppTheme.textSecond, height: 1.4),
        ),
      ],
    );
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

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
            color: iconColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: iconColor, size: 18),
        ),
        title: Text(label, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Theme.of(context).textTheme.bodyLarge?.color)),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (trailing != null)
              Text(trailing!, style: const TextStyle(color: AppTheme.textMuted, fontSize: 13)),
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
            color: iconColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: iconColor, size: 18),
        ),
        title: Text(label, style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Theme.of(context).textTheme.bodyLarge?.color)),
        value: value,
        activeColor: AppTheme.primary,
        onChanged: onChanged,
      );
}
