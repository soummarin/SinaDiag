import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:percent_indicator/percent_indicator.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import '../../providers/providers.dart';
import '../../models/models.dart';

class DiagnosisScreen extends ConsumerStatefulWidget {
  final String? initialPatientId;
  const DiagnosisScreen({super.key, this.initialPatientId});

  @override
  ConsumerState<DiagnosisScreen> createState() => _DiagnosisScreenState();
}

class _DiagnosisScreenState extends ConsumerState<DiagnosisScreen> {
  final _searchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _searchCtrl.addListener(() {
      ref.read(symptomSearchProvider.notifier).state = _searchCtrl.text;
    });
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _runDiagnosis() async {
    final selected = ref.read(selectedSymptomsProvider);
    if (selected.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text('Sélectionnez au moins un symptôme'),
          backgroundColor: AppTheme.warning,
          behavior: SnackBarBehavior.floating,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        ),
      );
      return;
    }
    await ref.read(diagnosisProvider.notifier).predict(selected.toList());
    // Scroll to results
    _scrollToBottom();
  }

  final _scrollKey = GlobalKey();
  void _scrollToBottom() {
    Future.delayed(const Duration(milliseconds: 400), () {
      Scrollable.ensureVisible(
        _scrollKey.currentContext ?? context,
        duration: const Duration(milliseconds: 500),
        curve: Curves.easeOut,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final symptomsAsync  = ref.watch(filteredSymptomsProvider);
    final selectedKeys   = ref.watch(selectedSymptomsProvider);
    final diagnosisAsync = ref.watch(diagnosisProvider);
    final allSymptoms    = ref.watch(symptomsProvider);

    return Scaffold(
      backgroundColor: AppTheme.background,
      appBar: AppBar(
        backgroundColor: AppTheme.primary,
        iconTheme:  const IconThemeData(color: Colors.white),
        title: const Text(
          'Diagnostic IA',
          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 18),
        ),
        actions: [
          if (selectedKeys.isNotEmpty)
            TextButton(
              onPressed: () {
                ref.read(selectedSymptomsProvider.notifier).clear();
                ref.read(diagnosisProvider.notifier).reset();
              },
              child: const Text('Réinitialiser', style: TextStyle(color: Colors.white70, fontSize: 13)),
            ),
        ],
      ),
      body: Column(
        children: [
          // ── Header Info Bar ──────────────────────────────────────────────
          Container(
            color: AppTheme.primary,
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Row(
              children: [
                const Icon(Icons.info_outline_rounded, color: Colors.white60, size: 16),
                const SizedBox(width: 8),
                const Expanded(
                  child: Text(
                    'Sélectionnez les symptômes observés chez votre patient',
                    style: TextStyle(color: Colors.white70, fontSize: 13),
                  ),
                ),
                if (selectedKeys.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: Text(
                      '${selectedKeys.length} sélectionné(s)',
                      style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 12),
                    ),
                  ),
              ],
            ),
          ),

          // ── Search Bar ───────────────────────────────────────────────────
          Container(
            color: Colors.white,
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
            child: TextField(
              controller: _searchCtrl,
              decoration: InputDecoration(
                hintText: 'Rechercher un symptôme...',
                prefixIcon: const Icon(Icons.search_rounded, color: AppTheme.primary),
                suffixIcon: _searchCtrl.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.close_rounded, color: AppTheme.textMuted),
                        onPressed: () {
                          _searchCtrl.clear();
                          ref.read(symptomSearchProvider.notifier).state = '';
                        },
                      )
                    : null,
                filled: true,
                fillColor: AppTheme.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: AppTheme.border),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: AppTheme.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: AppTheme.primary, width: 2),
                ),
                contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
              ),
            ),
          ),

          // ── Symptom Chips ───────────────────────────────────────────────
          Expanded(
            child: allSymptoms.when(
              loading: () => const Center(child: _LoadingDots()),
              error: (e, _) => Center(
                child: _ErrorWidget(
                  message: e.toString(),
                  onRetry: () => ref.invalidate(symptomsProvider),
                ),
              ),
              data: (_) => symptomsAsync.when(
                loading: () => const Center(child: _LoadingDots()),
                error: (e, _) => const SizedBox(),
                data: (list) => list.isEmpty
                    ? const Center(
                        child: Text(
                          'Aucun symptôme trouvé',
                          style: TextStyle(color: AppTheme.textMuted),
                        ),
                      )
                    : SingleChildScrollView(
                        padding: const EdgeInsets.fromLTRB(16, 16, 16, 140),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Selected chips preview (always visible)
                            if (selectedKeys.isNotEmpty) ...[
                              const Text(
                                'Symptômes sélectionnés',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.primary,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: selectedKeys.map((key) {
                                  final symptom = list.firstWhere(
                                    (s) => s.key == key,
                                    orElse: () => SymptomModel(key: key, label: key),
                                  );
                                  return _SymptomChip(
                                    symptom: symptom,
                                    isSelected: true,
                                    onTap: () => ref.read(selectedSymptomsProvider.notifier).toggle(key),
                                  );
                                }).toList(),
                              ),
                              const SizedBox(height: 16),
                              const Divider(color: AppTheme.border),
                              const SizedBox(height: 12),
                            ],

                            // All symptoms (categorized and hidden if diagnosis exists)
                            if (diagnosisAsync.value == null) ...[
                              Text(
                                'Tous les symptômes (${list.length})',
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.textSecond,
                                ),
                              ),
                              const SizedBox(height: 10),
                              ...() {
                                Map<String, List<SymptomModel>> grouped = {};
                                for (var s in list) {
                                  grouped.putIfAbsent(s.category, () => []).add(s);
                                }
                                return grouped.entries.map((entry) {
                                  return ExpansionTile(
                                    title: Text(entry.key, style: const TextStyle(fontWeight: FontWeight.w700)),
                                    initiallyExpanded: entry.key == 'Général',
                                    childrenPadding: const EdgeInsets.only(bottom: 16),
                                    children: [
                                      Wrap(
                                        spacing: 8,
                                        runSpacing: 8,
                                        alignment: WrapAlignment.start,
                                        children: entry.value.map((s) {
                                          final isSel = selectedKeys.contains(s.key);
                                          return _SymptomChip(
                                            symptom: s,
                                            isSelected: isSel,
                                            onTap: () => ref.read(selectedSymptomsProvider.notifier).toggle(s.key),
                                          );
                                        }).toList(),
                                      )
                                    ],
                                  );
                                }).toList();
                              }(),
                            ],

                            // Results section
                            const SizedBox(height: 24),
                            _DiagnosisResultSection(
                              key: _scrollKey,
                              diagnosisAsync: diagnosisAsync,
                              initialPatientId: widget.initialPatientId,
                            ),
                          ],
                        ),
                      ),
              ),
            ),
          ),
        ],
      ),

      // ── Sticky Bottom Button ───────────────────────────────────────────────
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 12),
          child: diagnosisAsync is AsyncLoading
              ? Container(
                  height: 56,
                  decoration: BoxDecoration(
                    gradient: AppTheme.aiGradient,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: const Center(
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white),
                        ),
                        SizedBox(width: 12),
                        Text(
                          'Analyse en cours...',
                          style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 15),
                        ),
                      ],
                    ),
                  ),
                )
              : GestureDetector(
                  onTap: _runDiagnosis,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 300),
                    height: 56,
                    decoration: BoxDecoration(
                      gradient: selectedKeys.isEmpty
                          ? const LinearGradient(colors: [Color(0xFFCBD5E1), Color(0xFFCBD5E1)])
                          : AppTheme.aiGradient,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: selectedKeys.isNotEmpty
                          ? [
                              BoxShadow(
                                color: AppTheme.accent.withValues(alpha: 0.4),
                                blurRadius: 16,
                                offset: const Offset(0, 6),
                              ),
                            ]
                          : [],
                    ),
                    child: Center(
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          const Icon(Icons.psychology_rounded, color: Colors.white, size: 20),
                          const SizedBox(width: 10),
                          Text(
                            selectedKeys.isEmpty
                                ? 'Sélectionnez des symptômes'
                                : 'Générer le Diagnostic IA',
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                              fontSize: 15,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
        ),
      ),
    );
  }
}

// ── Symptom Chip ──────────────────────────────────────────────────────────────

class _SymptomChip extends StatelessWidget {
  final SymptomModel symptom;
  final bool isSelected;
  final VoidCallback onTap;

  const _SymptomChip({
    required this.symptom,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          decoration: BoxDecoration(
            color: isSelected ? AppTheme.primary : Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(
              color: isSelected ? AppTheme.primary : AppTheme.border,
              width: isSelected ? 2 : 1,
            ),
            boxShadow: isSelected ? AppTheme.primaryShadow.map((s) => BoxShadow(
              color: AppTheme.primary.withValues(alpha: 0.15),
              blurRadius: 8,
              offset: const Offset(0, 2),
            )).toList() : [],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (isSelected) ...[
                const Icon(Icons.check_circle_rounded, color: Colors.white, size: 14),
                const SizedBox(width: 6),
              ],
              Text(
                symptom.label,
                style: TextStyle(
                  color: isSelected ? Colors.white : AppTheme.textSecond,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w400,
                  fontSize: 13,
                ),
              ),
            ],
          ),
        ),
      );
}

// ─── Diagnosis Result Section ─────────────────────────────────────────────────

class _DiagnosisResultSection extends StatelessWidget {
  final AsyncValue<DiagnosisResponse?> diagnosisAsync;
  final String? initialPatientId;

  const _DiagnosisResultSection({
    super.key,
    required this.diagnosisAsync,
    this.initialPatientId,
  });

  @override
  Widget build(BuildContext context) {
    return diagnosisAsync.when(
      data: (result) {
        if (result == null) return const SizedBox.shrink();
        return _ResultCard(result: result, initialPatientId: initialPatientId);
      },
      loading: () => const _LoadingDots(),
      error: (e, _) => Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: AppTheme.error.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppTheme.error.withValues(alpha: 0.3)),
        ),
        child: Row(
          children: [
            const Icon(Icons.error_outline_rounded, color: AppTheme.error, size: 24),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                e.toString(),
                style: const TextStyle(color: AppTheme.error, fontSize: 13),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// ─── Result Card ──────────────────────────────────────────────────────────────

class _ResultCard extends ConsumerWidget {
  final DiagnosisResponse result;
  final String? initialPatientId;
  const _ResultCard({required this.result, this.initialPatientId});

  Color _confColor(double c) =>
      c >= 80 ? AppTheme.success : c >= 55 ? AppTheme.warning : AppTheme.error;

  void _saveConsultation(BuildContext context, WidgetRef ref) {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      isScrollControlled: true,
      builder: (ctx) => _PatientSelectorSheet(result: result, initialPatientId: initialPatientId),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // ── Disclaimer ─────────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AppTheme.warning.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppTheme.warning.withValues(alpha: 0.3)),
            ),
            child: const Row(
              children: [
                Icon(Icons.warning_amber_rounded, color: AppTheme.warning, size: 16),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'Outil d\'aide à la décision. Le diagnostic final reste sous la responsabilité du médecin.',
                    style: TextStyle(
                      color: AppTheme.warning,
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ).animate().fadeIn(),
          const SizedBox(height: 16),

          // ── Results header ──────────────────────────────────────────────
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Résultats du Diagnostic',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: AppTheme.textPrimary),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: AppTheme.accent.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  result.modelVersion,
                  style: const TextStyle(color: AppTheme.accent, fontWeight: FontWeight.w600, fontSize: 11),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),

          // ── Prediction Cards ────────────────────────────────────────────
          ...result.predictions.asMap().entries.map((e) {
            final idx  = e.key;
            final pred = e.value;
            final col  = _confColor(pred.confidence);
            return Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: idx == 0 ? col.withValues(alpha: 0.4) : AppTheme.border,
                  width: idx == 0 ? 2 : 1,
                ),
                boxShadow: AppTheme.cardShadow,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          color: idx == 0 ? col : AppTheme.border,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Center(
                          child: Text(
                            '#${pred.rank}',
                            style: TextStyle(
                              color: idx == 0 ? Colors.white : AppTheme.textMuted,
                              fontWeight: FontWeight.w800,
                              fontSize: 12,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          pred.disease,
                          style: TextStyle(
                            fontSize: idx == 0 ? 16 : 14,
                            fontWeight: idx == 0 ? FontWeight.w800 : FontWeight.w600,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: LinearPercentIndicator(
                          percent: (pred.confidence / 100).clamp(0.0, 1.0),
                          lineHeight: 8,
                          animation: true,
                          animationDuration: 800,
                          backgroundColor: AppTheme.border,
                          progressColor: col,
                          barRadius: const Radius.circular(8),
                          padding: EdgeInsets.zero,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Text(
                        '${pred.confidence.toStringAsFixed(1)}%',
                        style: TextStyle(
                          color: col,
                          fontWeight: FontWeight.w800,
                          fontSize: 14,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ).animate().slideY(begin: 0.2, delay: Duration(milliseconds: 100 * idx)).fadeIn();
          }),

          const SizedBox(height: 16),

          if (result.explanations.isNotEmpty) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppTheme.accent.withValues(alpha: 0.06),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppTheme.accent.withValues(alpha: 0.25)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(Icons.psychology_alt_rounded, color: AppTheme.accent, size: 16),
                      SizedBox(width: 6),
                      Text(
                        'Explicabilité XAI (contribution locale)',
                        style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, color: AppTheme.accent),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: result.explanations.take(5).map((exp) => Chip(
                          label: Text(
                            '${exp.label}: ${exp.deltaConfidence >= 0 ? "+" : ""}${exp.deltaConfidence.toStringAsFixed(1)}%',
                            style: const TextStyle(fontSize: 11),
                          ),
                          visualDensity: VisualDensity.compact,
                        )).toList(),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
          ],

          if (result.ragContext != null) ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppTheme.success.withValues(alpha: 0.06),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppTheme.success.withValues(alpha: 0.25)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Référentiel RAG · ${result.ragContext!.specialty}',
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12.5, color: AppTheme.success),
                  ),
                  const SizedBox(height: 6),
                  Text(result.ragContext!.summary, style: const TextStyle(fontSize: 12)),
                  const SizedBox(height: 6),
                  Text('Examens : ${result.ragContext!.recommendedExams.join(" · ")}',
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 4),
                  Text('Drapeaux rouges : ${result.ragContext!.redFlags.join(" · ")}',
                      style: const TextStyle(fontSize: 11.5, color: AppTheme.error)),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ],

          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton.icon(
              onPressed: () => _saveConsultation(context, ref),
              icon: const Icon(Icons.save_rounded, color: Colors.white),
              label: const Text(
                'Sauvegarder la Consultation',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 16),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppTheme.primary,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                elevation: 4,
                shadowColor: AppTheme.primary.withValues(alpha: 0.5),
              ),
            ),
          ).animate().fadeIn(delay: 600.ms),
        ],
      );
}

// ─── Patient Selector Bottom Sheet ───────────────────────────────────────────

class _PatientSelectorSheet extends ConsumerStatefulWidget {
  final DiagnosisResponse result;
  final String? initialPatientId;
  const _PatientSelectorSheet({required this.result, this.initialPatientId});

  @override
  ConsumerState<_PatientSelectorSheet> createState() => _PatientSelectorSheetState();
}

class _PatientSelectorSheetState extends ConsumerState<_PatientSelectorSheet> {
  final _notesCtrl = TextEditingController();
  bool _saving = false;

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _persistConsultation(PatientModel patient) async {
    if (_saving) return;
    setState(() => _saving = true);
    try {
      final topPrediction = widget.result.predictions.isNotEmpty
          ? widget.result.predictions.first
          : const PredictionResult(disease: 'Indéterminé', confidence: 0, rank: 1);

      final created = await ref.read(historyProvider.notifier).createConsultation(
            patientId: patient.id,
            patientName: patient.fullName,
            symptoms: ref.read(selectedSymptomsProvider).toList(),
            predictions: widget.result.predictions,
            predictedDisease: topPrediction.disease,
            confidence: topPrediction.confidence,
            modelVersion: widget.result.modelVersion,
            notes: _notesCtrl.text.trim(),
          );

      // Refresh patients list so derniereConsultation stays in sync
      await ref.read(patientsProvider.notifier).load();

      ref.read(selectedSymptomsProvider.notifier).clear();
      ref.read(diagnosisProvider.notifier).reset();

      if (!mounted) return;
      Navigator.pop(context);
      context.replace('/consultation/${created.id}');
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Échec de la sauvegarde: $e'), backgroundColor: AppTheme.error),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final patientsAsync = ref.watch(patientsProvider);

    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: Container(
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        ),
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Associer à un patient',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: Theme.of(context).textTheme.bodyLarge?.color,
                  ),
                ),
                IconButton(icon: const Icon(Icons.close_rounded), onPressed: _saving ? null : () => Navigator.pop(context)),
              ],
            ),
            const SizedBox(height: 8),
            TextField(
              controller: _notesCtrl,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Notes cliniques (optionnel)',
                hintText: 'Observations, constantes vitales...',
              ),
            ),
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _saving ? null : () => _showQuickAddPatient(context),
                icon: const Icon(Icons.person_add_alt_1_rounded),
                label: const Text('Nouveau Patient'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.primary,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
            ),
            const SizedBox(height: 16),
            if (_saving)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 24),
                child: Center(child: CircularProgressIndicator(color: AppTheme.primary)),
              )
            else
              SizedBox(
                height: MediaQuery.of(context).size.height * 0.42,
                child: patientsAsync.when(
                  data: (patients) {
                    if (patients.isEmpty) {
                      return const Center(
                        child: Text('Aucun patient. Créez-en un ci-dessus.', style: TextStyle(color: AppTheme.textMuted)),
                      );
                    }
                    final sorted = [...patients];
                    if (widget.initialPatientId != null) {
                      sorted.sort((a, b) => a.id == widget.initialPatientId ? -1 : (b.id == widget.initialPatientId ? 1 : 0));
                    }
                    return ListView.separated(
                      itemCount: sorted.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 8),
                      itemBuilder: (ctx, i) {
                        final p = sorted[i];
                        final isPreselected = p.id == widget.initialPatientId;
                        return Container(
                          decoration: BoxDecoration(
                            border: Border.all(
                              color: isPreselected ? AppTheme.primary : AppTheme.border,
                              width: isPreselected ? 2 : 1,
                            ),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: ListTile(
                            contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            leading: CircleAvatar(
                              backgroundColor: AppTheme.primary.withValues(alpha: 0.1),
                              child: Text(
                                p.fullName.isNotEmpty ? p.fullName[0].toUpperCase() : '?',
                                style: const TextStyle(color: AppTheme.primary, fontWeight: FontWeight.w800),
                              ),
                            ),
                            title: Text(p.fullName, style: const TextStyle(fontWeight: FontWeight.w700)),
                            subtitle: Text('${p.age ?? "--"} ans • ${p.type ?? ""}', style: const TextStyle(fontSize: 12)),
                            trailing: const Icon(Icons.save_alt_rounded, color: AppTheme.primary),
                            onTap: () => _persistConsultation(p),
                          ),
                        );
                      },
                    );
                  },
                  loading: () => const Center(child: CircularProgressIndicator(color: AppTheme.primary)),
                  error: (e, _) => Center(child: Text('Erreur: $e')),
                ),
              ),
          ],
        ),
      ),
    );
  }

  void _showQuickAddPatient(BuildContext context) {
    final nomCtrl = TextEditingController();
    final prenomCtrl = TextEditingController();
    bool creating = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: const Text('Nouveau Patient'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nomCtrl,
                decoration: const InputDecoration(labelText: 'Nom *', border: OutlineInputBorder()),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: prenomCtrl,
                decoration: const InputDecoration(labelText: 'Prénom', border: OutlineInputBorder()),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: creating ? null : () => Navigator.pop(ctx), child: const Text('Annuler')),
            ElevatedButton(
              onPressed: creating
                  ? null
                  : () async {
                      if (nomCtrl.text.trim().isEmpty) return;
                      setDialogState(() => creating = true);
                      try {
                        await ref.read(patientsProvider.notifier).createPatient({
                          'nom': nomCtrl.text.trim(),
                          'prenom': prenomCtrl.text.trim(),
                          'type': 'etudiant',
                          'statut': 'Actif',
                        });
                        if (ctx.mounted) Navigator.pop(ctx);
                      } catch (e) {
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(content: Text('Erreur: $e'), backgroundColor: AppTheme.error),
                          );
                        }
                      } finally {
                        if (ctx.mounted) setDialogState(() => creating = false);
                      }
                    },
              child: creating
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                  : const Text('Créer'),
            ),
          ],
        ),
      ),
    );
  }
}

// ─── Loading Dots ─────────────────────────────────────────────────────────────

class _LoadingDots extends StatelessWidget {
  const _LoadingDots();

  @override
  Widget build(BuildContext context) => Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            width: 56,
            height: 56,
            decoration: BoxDecoration(
              color: AppTheme.primary.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Center(
              child: CircularProgressIndicator(
                color: AppTheme.primary,
                strokeWidth: 3,
              ),
            ),
          ).animate(onPlay: (c) => c.repeat()).shimmer(color: AppTheme.accent),
          const SizedBox(height: 16),
          const Text('Chargement...', style: TextStyle(color: AppTheme.textMuted, fontSize: 14)),
        ],
      );
}

// ─── Error Widget ─────────────────────────────────────────────────────────────

class _ErrorWidget extends StatelessWidget {
  final String message;
  final VoidCallback onRetry;

  const _ErrorWidget({required this.message, required this.onRetry});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 64,
                height: 64,
                decoration: BoxDecoration(
                  color: AppTheme.error.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Icon(Icons.wifi_off_rounded, color: AppTheme.error, size: 32),
              ),
              const SizedBox(height: 16),
              const Text(
                'Connexion au serveur impossible',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700, color: AppTheme.textPrimary),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(
                message,
                style: const TextStyle(fontSize: 13, color: AppTheme.textMuted),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24),
              ElevatedButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded),
                label: const Text('Réessayer'),
              ),
            ],
          ),
        ),
      );
}
