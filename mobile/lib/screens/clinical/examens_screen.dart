import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../config/app_theme.dart';
import '../../models/models.dart';
import '../../providers/providers.dart';

class ExamensScreen extends ConsumerWidget {
  const ExamensScreen({super.key});

  void _showCreateDialog(BuildContext context, WidgetRef ref) {
    final patients = ref.read(patientsProvider).value ?? [];
    final doctorName = ref.read(authProvider).user?.fullName ?? 'Médecin';
    final patientCtrl = TextEditingController();
    final typeCtrl = TextEditingController();
    final categorieCtrl = TextEditingController(text: 'Bilan clinique');
    final diagnosticCtrl = TextEditingController();
    final orientationCtrl = TextEditingController();
    String selectedPatientId = '';
    String urgence = 'Normal';
    bool saving = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text('Nouvel Examen Médical', style: TextStyle(fontWeight: FontWeight.w800)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (patients.isNotEmpty)
                  DropdownButtonFormField<String>(
                    value: selectedPatientId.isEmpty ? null : selectedPatientId,
                    decoration: const InputDecoration(labelText: 'Patient existant (optionnel)'),
                    items: patients
                        .map((p) => DropdownMenuItem(value: p.id, child: Text(p.fullName)))
                        .toList(),
                    onChanged: (id) {
                      setDialogState(() {
                        selectedPatientId = id ?? '';
                        final match = patients.where((p) => p.id == id).toList();
                        if (match.isNotEmpty) patientCtrl.text = match.first.fullName;
                      });
                    },
                  ),
                const SizedBox(height: 10),
                TextField(
                  controller: patientCtrl,
                  decoration: const InputDecoration(labelText: 'Nom du patient *'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: typeCtrl,
                  decoration: const InputDecoration(labelText: 'Type d\'examen *'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: categorieCtrl,
                  decoration: const InputDecoration(labelText: 'Catégorie *'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: diagnosticCtrl,
                  decoration: const InputDecoration(labelText: 'Motif / Diagnostic *'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: orientationCtrl,
                  decoration: const InputDecoration(labelText: 'Orientation *'),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: urgence,
                  decoration: const InputDecoration(labelText: 'Urgence'),
                  items: const [
                    DropdownMenuItem(value: 'Normal', child: Text('Normal')),
                    DropdownMenuItem(value: 'Urgent', child: Text('Urgent')),
                  ],
                  onChanged: (v) => setDialogState(() => urgence = v ?? 'Normal'),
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
                      if (patientCtrl.text.trim().isEmpty ||
                          typeCtrl.text.trim().isEmpty ||
                          diagnosticCtrl.text.trim().isEmpty ||
                          orientationCtrl.text.trim().isEmpty) {
                        return;
                      }
                      setDialogState(() => saving = true);
                      try {
                        await ref.read(examensProvider.notifier).create({
                          'patient': patientCtrl.text.trim(),
                          'patientId': selectedPatientId,
                          'type': typeCtrl.text.trim(),
                          'categorie': categorieCtrl.text.trim(),
                          'date': DateTime.now().toIso8601String().split('T').first,
                          'medecin': doctorName,
                          'diagnostic': diagnosticCtrl.text.trim(),
                          'orientation': orientationCtrl.text.trim(),
                          'urgence': urgence,
                          'statut': 'En attente',
                        });
                        if (ctx.mounted) Navigator.pop(ctx);
                      } catch (e) {
                        if (ctx.mounted) setDialogState(() => saving = false);
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Erreur: $e'), backgroundColor: AppTheme.error),
                          );
                        }
                      }
                    },
              child: saving
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : const Text('Créer'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final examensAsync = ref.watch(examensProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: const Text('Examens Médicaux', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_rounded, color: AppTheme.primary),
            onPressed: () => _showCreateDialog(context, ref),
          ),
        ],
      ),
      body: examensAsync.when(
        loading: () => const Center(child: CircularProgressIndicator(color: AppTheme.primary)),
        error: (e, _) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text('Erreur: $e', style: const TextStyle(color: AppTheme.error)),
              const SizedBox(height: 12),
              ElevatedButton(onPressed: () => ref.read(examensProvider.notifier).load(), child: const Text('Réessayer')),
            ],
          ),
        ),
        data: (list) {
          if (list.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.biotech_rounded, size: 56, color: AppTheme.textMuted),
                  const SizedBox(height: 12),
                  const Text('Aucun examen enregistré', style: TextStyle(color: AppTheme.textMuted)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: () => _showCreateDialog(context, ref),
                    icon: const Icon(Icons.add_rounded),
                    label: const Text('Prescrire un examen'),
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () => ref.read(examensProvider.notifier).load(),
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: list.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (ctx, i) => _ExamenCard(examen: list[i]),
            ),
          );
        },
      ),
    );
  }
}

class _ExamenCard extends ConsumerWidget {
  final ExamenModel examen;
  const _ExamenCard({required this.examen});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isUrgent = examen.urgence.toLowerCase().contains('urgent');
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: isUrgent ? AppTheme.error.withValues(alpha: 0.4) : AppTheme.border),
        boxShadow: AppTheme.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(examen.type, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: (examen.statut == 'Terminé' ? AppTheme.success : AppTheme.warning).withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  examen.statut,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: examen.statut == 'Terminé' ? AppTheme.success : AppTheme.warning,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text('Patient : ${examen.patient} • ${examen.date}',
              style: const TextStyle(color: AppTheme.textSecond, fontSize: 13)),
          const SizedBox(height: 4),
          Text('Diagnostic : ${examen.diagnostic}', style: const TextStyle(color: AppTheme.textMuted, fontSize: 12)),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              if (examen.statut != 'Terminé')
                TextButton.icon(
                  onPressed: () {
                    final payload = examen.toPayload()..['statut'] = 'Terminé';
                    ref.read(examensProvider.notifier).update(examen.id, payload);
                  },
                  icon: const Icon(Icons.check_circle_outline_rounded, size: 16),
                  label: const Text('Terminer'),
                ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, color: AppTheme.error, size: 20),
                onPressed: () => ref.read(examensProvider.notifier).delete(examen.id),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
