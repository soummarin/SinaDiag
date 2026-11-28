import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import '../../models/models.dart';
import '../../providers/providers.dart';

class PatientProfileScreen extends ConsumerWidget {
  final String patientId;

  const PatientProfileScreen({super.key, required this.patientId});

  void _showEditDialog(BuildContext context, WidgetRef ref, PatientModel patient) {
    final nomCtrl = TextEditingController(text: patient.nom);
    final prenomCtrl = TextEditingController(text: patient.prenom ?? '');
    final ageCtrl = TextEditingController(text: patient.age?.toString() ?? '');
    final telCtrl = TextEditingController(text: patient.telephone ?? '');
    final emailCtrl = TextEditingController(text: patient.email ?? '');
    String statut = patient.statut ?? 'Actif';
    bool saving = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text('Modifier le patient', style: TextStyle(fontWeight: FontWeight.w800)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: nomCtrl, decoration: const InputDecoration(labelText: 'Nom')),
                const SizedBox(height: 10),
                TextField(controller: prenomCtrl, decoration: const InputDecoration(labelText: 'Prénom')),
                const SizedBox(height: 10),
                TextField(
                  controller: ageCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Âge'),
                ),
                const SizedBox(height: 10),
                TextField(controller: telCtrl, decoration: const InputDecoration(labelText: 'Téléphone')),
                const SizedBox(height: 10),
                TextField(controller: emailCtrl, decoration: const InputDecoration(labelText: 'E-mail')),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: ['Actif', 'Inactif', 'Urgent'].contains(statut) ? statut : 'Actif',
                  decoration: const InputDecoration(labelText: 'Statut'),
                  items: const [
                    DropdownMenuItem(value: 'Actif', child: Text('Actif')),
                    DropdownMenuItem(value: 'Inactif', child: Text('Inactif')),
                    DropdownMenuItem(value: 'Urgent', child: Text('Urgent')),
                  ],
                  onChanged: (v) => setDialogState(() => statut = v ?? 'Actif'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: saving ? null : () => Navigator.pop(ctx), child: const Text('Annuler')),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (nomCtrl.text.trim().isEmpty) return;
                      setDialogState(() => saving = true);
                      try {
                        await ref.read(patientsProvider.notifier).updatePatient(patient.id, {
                          'nom': nomCtrl.text.trim(),
                          'prenom': prenomCtrl.text.trim(),
                          if (int.tryParse(ageCtrl.text.trim()) != null)
                            'age': int.parse(ageCtrl.text.trim()),
                          'telephone': telCtrl.text.trim(),
                          'email': emailCtrl.text.trim(),
                          'statut': statut,
                        });
                        if (ctx.mounted) Navigator.pop(ctx);
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Patient mis à jour !'), backgroundColor: AppTheme.success),
                          );
                        }
                      } catch (e) {
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Erreur: $e'), backgroundColor: AppTheme.error),
                          );
                        }
                      } finally {
                        if (ctx.mounted) setDialogState(() => saving = false);
                      }
                    },
              child: saving
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('Enregistrer'),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _confirmDelete(BuildContext context, WidgetRef ref, PatientModel patient) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Supprimer le dossier ?', style: TextStyle(fontWeight: FontWeight.w800)),
        content: Text('Voulez-vous supprimer définitivement le dossier de ${patient.fullName} ?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.error),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Supprimer'),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    try {
      await ref.read(patientsProvider.notifier).deletePatient(patient.id);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Patient supprimé.'), backgroundColor: AppTheme.success),
        );
        context.pop();
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Erreur: $e'), backgroundColor: AppTheme.error),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final patientsAsync = ref.watch(patientsProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: const Text('Profil du Patient', style: TextStyle(fontWeight: FontWeight.w700)),
        backgroundColor: Colors.transparent,
        elevation: 0,
        actions: patientsAsync.maybeWhen(
          data: (patients) {
            final match = patients.where((p) => p.id == patientId).toList();
            if (match.isEmpty) return const <Widget>[];
            final patient = match.first;
            return [
              IconButton(
                icon: const Icon(Icons.edit_outlined, color: AppTheme.primary),
                tooltip: 'Modifier',
                onPressed: () => _showEditDialog(context, ref, patient),
              ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, color: AppTheme.error),
                tooltip: 'Supprimer',
                onPressed: () => _confirmDelete(context, ref, patient),
              ),
            ];
          },
          orElse: () => const <Widget>[],
        ),
      ),
      body: patientsAsync.when(
        loading: () => const Center(child: CircularProgressIndicator(color: AppTheme.primary)),
        error: (e, _) => Center(child: Text('Erreur: $e')),
        data: (patients) {
          final matches = patients.where((p) => p.id == patientId).toList();
          if (matches.isEmpty) {
            return const Center(child: Text('Patient introuvable'));
          }
          final patient = matches.first;

          return SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  padding: const EdgeInsets.all(24),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surface,
                    borderRadius: BorderRadius.circular(24),
                    boxShadow: AppTheme.cardShadow,
                    border: Border.all(color: AppTheme.border),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 72,
                        height: 72,
                        decoration: BoxDecoration(
                          color: AppTheme.primary.withValues(alpha: 0.1),
                          shape: BoxShape.circle,
                        ),
                        child: Center(
                          child: Text(
                            patient.fullName.isNotEmpty ? patient.fullName[0].toUpperCase() : '?',
                            style: const TextStyle(
                              color: AppTheme.primary,
                              fontSize: 28,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              patient.fullName,
                              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${patient.age ?? "--"} ans • ${patient.type ?? "Non spécifié"}',
                              style: const TextStyle(color: AppTheme.textMuted, fontSize: 14),
                            ),
                            const SizedBox(height: 8),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: AppTheme.success.withValues(alpha: 0.12),
                                borderRadius: BorderRadius.circular(8),
                              ),
                              child: Text(
                                patient.statut ?? 'Actif',
                                style: const TextStyle(color: AppTheme.success, fontWeight: FontWeight.w700, fontSize: 11),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ).animate().slideY(begin: 0.1).fadeIn(),
                const SizedBox(height: 24),
                const Text('Informations Médicales', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                const SizedBox(height: 12),
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppTheme.border),
                    boxShadow: AppTheme.cardShadow,
                  ),
                  child: Column(
                    children: [
                      _InfoRow('Dernière consultation', patient.derniereConsultation?.isNotEmpty == true ? patient.derniereConsultation! : 'Aucune'),
                      const Divider(color: AppTheme.border, height: 24),
                      _InfoRow('Téléphone', patient.telephone?.isNotEmpty == true ? patient.telephone! : 'Non renseigné'),
                      const Divider(color: AppTheme.border, height: 24),
                      _InfoRow('Email', patient.email?.isNotEmpty == true ? patient.email! : 'Non renseigné'),
                      if (patient.allergies != null && patient.allergies!.isNotEmpty) ...[
                        const Divider(color: AppTheme.border, height: 24),
                        _InfoRow('Allergies', patient.allergies!),
                      ],
                      if (patient.antecedentsMedicaux != null && patient.antecedentsMedicaux!.isNotEmpty) ...[
                        const Divider(color: AppTheme.border, height: 24),
                        _InfoRow('Antécédents', patient.antecedentsMedicaux!),
                      ],
                    ],
                  ),
                ).animate().slideY(begin: 0.1, delay: 100.ms).fadeIn(),
                const SizedBox(height: 32),
                SizedBox(
                  width: double.infinity,
                  height: 56,
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      gradient: AppTheme.aiGradient,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [
                        BoxShadow(
                          color: AppTheme.accent.withValues(alpha: 0.4),
                          blurRadius: 16,
                          offset: const Offset(0, 8),
                        ),
                      ],
                    ),
                    child: ElevatedButton.icon(
                      onPressed: () => context.push('/diagnosis?patientId=${patient.id}'),
                      icon: const Icon(Icons.psychology_rounded, color: Colors.white),
                      label: const Text(
                        'Démarrer un diagnostic IA',
                        style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 15),
                      ),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: Colors.transparent,
                        shadowColor: Colors.transparent,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                      ),
                    ),
                  ),
                ).animate().fadeIn(delay: 200.ms),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  final String label;
  final String value;
  const _InfoRow(this.label, this.value);

  @override
  Widget build(BuildContext context) => Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(color: AppTheme.textMuted, fontSize: 14)),
          const SizedBox(width: 12),
          Flexible(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
            ),
          ),
        ],
      );
}
