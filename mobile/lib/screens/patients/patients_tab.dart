import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import '../../providers/providers.dart';
import '../../models/models.dart';

class PatientsTab extends ConsumerStatefulWidget {
  const PatientsTab({super.key});

  @override
  ConsumerState<PatientsTab> createState() => _PatientsTabState();
}

class _PatientsTabState extends ConsumerState<PatientsTab> {
  bool _isSearching = false;
  final _searchCtrl = TextEditingController();

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  void _showAddPatientSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
        child: const _AddPatientSheet(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final patientsAsync = ref.watch(filteredPatientsProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        backgroundColor: Theme.of(context).colorScheme.surface,
        elevation: 0,
        title: _isSearching
            ? TextField(
                controller: _searchCtrl,
                autofocus: true,
                decoration: const InputDecoration(
                  hintText: 'Rechercher un patient...',
                  border: InputBorder.none,
                ),
                onChanged: (val) => ref.read(patientSearchProvider.notifier).state = val,
              )
            : Text(
                Tr.get(ref.watch(localeProvider), 'patients'),
                style: TextStyle(
                  color: Theme.of(context).textTheme.bodyLarge?.color,
                  fontWeight: FontWeight.w800,
                ),
              ),
        actions: [
          IconButton(
            icon: Icon(_isSearching ? Icons.close_rounded : Icons.search_rounded, color: Theme.of(context).iconTheme.color),
            onPressed: () {
              if (_isSearching) {
                _searchCtrl.clear();
                ref.read(patientSearchProvider.notifier).state = '';
              }
              setState(() => _isSearching = !_isSearching);
            },
          ),
          if (!_isSearching)
            IconButton(
              icon: const Icon(Icons.add_rounded, color: AppTheme.primary),
              onPressed: _showAddPatientSheet,
            ),
        ],
      ),
      body: patientsAsync.when(
        data: (patients) {
          if (patients.isEmpty) {
            return Center(
              child: Text(
                Tr.get(ref.watch(localeProvider), 'no_consult'),
                style: const TextStyle(color: AppTheme.textMuted),
              ),
            );
          }
          return RefreshIndicator(
            onRefresh: () async => ref.refresh(patientsProvider),
            child: ListView.separated(
              padding: const EdgeInsets.only(top: 16, left: 20, right: 20, bottom: 100),
              itemCount: patients.length,
              separatorBuilder: (_, __) => const SizedBox(height: 12),
              itemBuilder: (context, index) {
                final patient = patients[index];
                return _PatientCard(patient: patient);
              },
            ),
          );
        },
        loading: () => const Center(
          child: CircularProgressIndicator(color: AppTheme.primary),
        ),
        error: (err, stack) => Center(
          child: Text(
            'Erreur: $err',
            style: const TextStyle(color: AppTheme.error),
          ),
        ),
      ),
    );
  }
}


class _PatientCard extends StatelessWidget {
  final PatientModel patient;
  const _PatientCard({required this.patient});

  @override
  Widget build(BuildContext context) {
    final card = Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppTheme.border),
        boxShadow: AppTheme.cardShadow,
      ),
      child: Row(
        children: [
          Container(
            width: 50,
            height: 50,
            decoration: BoxDecoration(
              color: AppTheme.primary.withOpacity(0.1),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Center(
              child: Text(
                patient.prenom?.isNotEmpty == true
                    ? patient.prenom![0].toUpperCase()
                    : patient.nom.isNotEmpty
                        ? patient.nom[0].toUpperCase()
                        : 'P',
                style: const TextStyle(
                  color: AppTheme.primary,
                  fontSize: 20,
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
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 16,
                    color: Theme.of(context).textTheme.bodyLarge?.color,
                  ),
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    if (patient.age != null)
                      Text(
                        '${patient.age} ans',
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppTheme.textSecond,
                        ),
                      ),
                    if (patient.age != null && patient.type != null)
                      const Text(
                        ' • ',
                        style: TextStyle(color: AppTheme.textMuted),
                      ),
                    if (patient.type != null)
                      Text(
                        patient.type!,
                        style: const TextStyle(
                          fontSize: 13,
                          color: AppTheme.textSecond,
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),
          const Icon(
            Icons.chevron_right_rounded,
            color: AppTheme.textMuted,
          ),
        ],
      ),
    ).animate().slideX(begin: 0.05).fadeIn();
    
    return GestureDetector(
      onTap: () => context.push('/patient/${patient.id}'),
      child: card,
    );
  }
}

class _AddPatientSheet extends ConsumerStatefulWidget {
  const _AddPatientSheet();

  @override
  ConsumerState<_AddPatientSheet> createState() => _AddPatientSheetState();
}

class _AddPatientSheetState extends ConsumerState<_AddPatientSheet> {
  final _nomCtrl = TextEditingController();
  final _ageCtrl = TextEditingController();

  void _submit() {
    final nom = _nomCtrl.text.trim();
    if (nom.isEmpty) return;

    final newP = PatientModel(
      id: DateTime.now().millisecondsSinceEpoch.toString(),
      nom: nom,
      age: int.tryParse(_ageCtrl.text),
      type: 'Nouveau patient',
      statut: 'Actif',
    );

    ref.read(patientsProvider.notifier).addPatientLocal(newP);
    Navigator.pop(context);
    
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: const Text('Patient ajouté localement avec succès !'),
        backgroundColor: AppTheme.success,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('Nouveau Patient', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Theme.of(context).textTheme.bodyLarge?.color)),
              IconButton(icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(context)),
            ],
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _nomCtrl,
            decoration: InputDecoration(
              labelText: 'Nom Complet',
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _ageCtrl,
            keyboardType: TextInputType.number,
            decoration: InputDecoration(
              labelText: 'Âge',
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
            ),
          ),
          const SizedBox(height: 24),
          SizedBox(
            width: double.infinity,
            height: 52,
            child: ElevatedButton(
              onPressed: _submit,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.primary,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              child: const Text('Ajouter', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16)),
            ),
          ),
          const SizedBox(height: 12),
        ],
      ),
    );
  }
}

