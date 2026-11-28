import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../config/app_theme.dart';
import '../../models/models.dart';
import '../../providers/providers.dart';

class OrdonnancesScreen extends ConsumerWidget {
  const OrdonnancesScreen({super.key});

  void _showCreateDialog(BuildContext context, WidgetRef ref) {
    final patients = ref.read(patientsProvider).value ?? [];
    final doctorName = ref.read(authProvider).user?.fullName ?? 'Médecin';
    final patientCtrl = TextEditingController();
    final diagnosticCtrl = TextEditingController();
    final dureeCtrl = TextEditingController(text: '7 jours');
    final medNomCtrl = TextEditingController();
    final medPosoCtrl = TextEditingController();
    final instructionsCtrl = TextEditingController();
    String selectedPatientId = '';
    bool saving = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Text('Nouvelle Ordonnance', style: TextStyle(fontWeight: FontWeight.w800)),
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
                TextField(controller: diagnosticCtrl, decoration: const InputDecoration(labelText: 'Diagnostic *')),
                const SizedBox(height: 10),
                TextField(controller: medNomCtrl, decoration: const InputDecoration(labelText: 'Médicament principal *')),
                const SizedBox(height: 10),
                TextField(controller: medPosoCtrl, decoration: const InputDecoration(labelText: 'Posologie')),
                const SizedBox(height: 10),
                TextField(controller: dureeCtrl, decoration: const InputDecoration(labelText: 'Durée')),
                const SizedBox(height: 10),
                TextField(
                  controller: instructionsCtrl,
                  maxLines: 2,
                  decoration: const InputDecoration(labelText: 'Instructions'),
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
                      if (patientCtrl.text.trim().isEmpty || diagnosticCtrl.text.trim().isEmpty) return;
                      setDialogState(() => saving = true);
                      try {
                        final meds = medNomCtrl.text.trim().isNotEmpty
                            ? [
                                {
                                  'nom': medNomCtrl.text.trim(),
                                  'posologie': medPosoCtrl.text.trim(),
                                  'duree': dureeCtrl.text.trim(),
                                }
                              ]
                            : <Map<String, dynamic>>[];
                        await ref.read(ordonnancesProvider.notifier).create({
                          'patient': patientCtrl.text.trim(),
                          'patientId': selectedPatientId,
                          'medecin': doctorName,
                          'date': DateTime.now().toIso8601String().split('T').first,
                          'duree': dureeCtrl.text.trim(),
                          'statut': 'Active',
                          'diagnostic': diagnosticCtrl.text.trim(),
                          'instructions': instructionsCtrl.text.trim(),
                          'medicaments': meds,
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
    final asyncList = ref.watch(ordonnancesProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: const Text('Ordonnances', style: TextStyle(fontWeight: FontWeight.w800)),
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
              ElevatedButton(onPressed: () => ref.read(ordonnancesProvider.notifier).load(), child: const Text('Réessayer')),
            ],
          ),
        ),
        data: (list) {
          if (list.isEmpty) {
            return Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.medication_rounded, size: 56, color: AppTheme.textMuted),
                  const SizedBox(height: 12),
                  const Text('Aucune ordonnance enregistrée', style: TextStyle(color: AppTheme.textMuted)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: () => _showCreateDialog(context, ref),
                    icon: const Icon(Icons.add_rounded),
                    label: const Text('Nouvelle ordonnance'),
                  ),
                ],
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () => ref.read(ordonnancesProvider.notifier).load(),
            child: ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: list.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (ctx, i) => _OrdonnanceCard(item: list[i]),
            ),
          );
        },
      ),
    );
  }
}

class _OrdonnanceCard extends ConsumerWidget {
  final OrdonnanceModel item;
  const _OrdonnanceCard({required this.item});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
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
                  color: AppTheme.primary.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(item.statut, style: const TextStyle(color: AppTheme.primary, fontSize: 11, fontWeight: FontWeight.w700)),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text('${item.diagnostic} • ${item.date}', style: const TextStyle(color: AppTheme.textSecond, fontSize: 13)),
          if (item.medicaments.isNotEmpty) ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              runSpacing: 4,
              children: item.medicaments
                  .map((m) => Chip(
                        label: Text('${m.nom} ${m.posologie}'.trim(), style: const TextStyle(fontSize: 11)),
                        visualDensity: VisualDensity.compact,
                      ))
                  .toList(),
            ),
          ],
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              if (item.statut == 'Active')
                TextButton(
                  onPressed: () {
                    final payload = item.toPayload()..['statut'] = 'Terminée';
                    ref.read(ordonnancesProvider.notifier).update(item.id, payload);
                  },
                  child: const Text('Clôturer'),
                ),
              IconButton(
                icon: const Icon(Icons.delete_outline_rounded, color: AppTheme.error, size: 20),
                onPressed: () => ref.read(ordonnancesProvider.notifier).delete(item.id),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
