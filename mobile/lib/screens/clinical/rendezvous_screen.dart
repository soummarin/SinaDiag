import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../config/app_theme.dart';
import '../../models/models.dart';
import '../../providers/providers.dart';

class RendezVousScreen extends ConsumerWidget {
  const RendezVousScreen({super.key});

  void _showCreateDialog(BuildContext context, WidgetRef ref) {
    final patients = ref.read(patientsProvider).value ?? [];
    final doctorName = ref.read(authProvider).user?.fullName ?? 'Médecin';
    final patientCtrl = TextEditingController();
    final dateCtrl = TextEditingController(text: DateTime.now().toIso8601String().split('T').first);
    final heureCtrl = TextEditingController(text: '09:30');
    final motifCtrl = TextEditingController();
    String selectedPatientId = '';
    String type = 'Consultation';
    bool saving = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text('Nouveau Rendez-vous', style: TextStyle(fontWeight: FontWeight.w800)),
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
                TextField(controller: patientCtrl, decoration: const InputDecoration(labelText: 'Patient *')),
                const SizedBox(height: 10),
                DropdownButtonFormField<String>(
                  value: type,
                  decoration: const InputDecoration(labelText: 'Type'),
                  items: const [
                    DropdownMenuItem(value: 'Consultation', child: Text('Consultation')),
                    DropdownMenuItem(value: 'Suivi', child: Text('Suivi')),
                    DropdownMenuItem(value: 'Urgence', child: Text('Urgence')),
                  ],
                  onChanged: (v) => setDialogState(() => type = v ?? 'Consultation'),
                ),
                const SizedBox(height: 10),
                TextField(controller: dateCtrl, decoration: const InputDecoration(labelText: 'Date (YYYY-MM-DD) *')),
                const SizedBox(height: 10),
                TextField(controller: heureCtrl, decoration: const InputDecoration(labelText: 'Heure (HH:MM) *')),
                const SizedBox(height: 10),
                TextField(controller: motifCtrl, decoration: const InputDecoration(labelText: 'Motif *')),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: saving ? null : () => Navigator.pop(ctx), child: const Text('Annuler')),
            ElevatedButton(
              onPressed: saving
                  ? null
                  : () async {
                      if (patientCtrl.text.trim().isEmpty || motifCtrl.text.trim().isEmpty) return;
                      setDialogState(() => saving = true);
                      try {
                        await ref.read(rendezVousProvider.notifier).create({
                          'patient': patientCtrl.text.trim(),
                          'patientId': selectedPatientId,
                          'type': type,
                          'date': dateCtrl.text.trim(),
                          'heure': heureCtrl.text.trim(),
                          'duree': '30 min',
                          'medecin': doctorName,
                          'motif': motifCtrl.text.trim(),
                          'statut': 'Programmé',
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
                  : const Text('Planifier'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final asyncList = ref.watch(rendezVousProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: const Text('Rendez-vous', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          IconButton(
            icon: const Icon(Icons.add_rounded, color: AppTheme.primary),
            onPressed: () => _showCreateDialog(context, ref),
          ),
        ],
      ),
      body: asyncList.when(
        loading: () => const Center(child: CircularProgressIndicator(color: AppTheme.primary)),
        error: (e, _) => Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Text('Erreur: $e', style: const TextStyle(color: AppTheme.error)),
              const SizedBox(height: 12),
              ElevatedButton(onPressed: () => ref.read(rendezVousProvider.notifier).load(), child: const Text('Réessayer')),
            ],
          ),
        ),
        data: (list) {
          if (list.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.calendar_month_rounded, size: 56, color: AppTheme.textMuted),
                  const SizedBox(height: 12),
                  const Text('Aucun rendez-vous planifié', style: TextStyle(color: AppTheme.textMuted)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: () => _showCreateDialog(context, ref),
                    icon: const Icon(Icons.add_rounded),
                    label: const Text('Nouveau rendez-vous'),
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () => ref.read(rendezVousProvider.notifier).load(),
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: list.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (ctx, i) => _RdvCard(item: list[i]),
            ),
          );
        },
      ),
    );
  }
}

class _RdvCard extends ConsumerWidget {
  final RendezVousModel item;
  const _RdvCard({required this.item});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isDone = item.statut == 'Terminé' || item.statut == 'Confirmé';
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.border),
        boxShadow: AppTheme.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(item.patient, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15))),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: (isDone ? AppTheme.success : AppTheme.primary).withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  item.statut,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: isDone ? AppTheme.success : AppTheme.primary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text('${item.date} à ${item.heure} • ${item.type}',
              style: const TextStyle(color: AppTheme.textSecond, fontSize: 13)),
          const SizedBox(height: 4),
          Text(item.motif, style: const TextStyle(color: AppTheme.textMuted, fontSize: 12)),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              if (item.statut != 'Terminé')
                TextButton.icon(
                  onPressed: () {
                    final payload = item.toPayload()..['statut'] = 'Terminé';
                    ref.read(rendezVousProvider.notifier).update(item.id, payload);
                  },
                  icon: const Icon(Icons.check_rounded, size: 16),
                  label: const Text('Terminer'),
                ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, color: AppTheme.error, size: 20),
                onPressed: () => ref.read(rendezVousProvider.notifier).delete(item.id),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
