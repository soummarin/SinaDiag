import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:go_router/go_router.dart';
import '../../config/app_theme.dart';
import '../../providers/providers.dart';
import '../../models/models.dart';

class HomeTab extends ConsumerWidget {
  const HomeTab({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth     = ref.watch(authProvider);
    final patients = ref.watch(patientsProvider);
    final history  = ref.watch(historyProvider);
    final stats    = ref.watch(statsProvider);
    final alerts   = stats.value?.alerts ?? const [];
    final user     = auth.user;

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      body: CustomScrollView(
        slivers: [
          // ── Header ──────────────────────────────────────────────────────────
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
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Bonjour, Dr. ${user?.firstName ?? 'Médecin'} 👋',
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            user?.role ?? 'Médecin spécialiste',
                            style: const TextStyle(color: Colors.white70, fontSize: 14),
                          ),
                        ],
                      ),
                      GestureDetector(
                        onTap: () {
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
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Text('Centre de Notifications', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: Theme.of(context).textTheme.bodyLarge?.color)),
                                      IconButton(icon: const Icon(Icons.close_rounded), onPressed: () => Navigator.pop(ctx)),
                                    ],
                                  ),
                                  const SizedBox(height: 16),
                                  if (alerts.isEmpty)
                                    const Center(
                                      child: Padding(
                                        padding: EdgeInsets.symmetric(vertical: 32),
                                        child: Column(
                                          children: [
                                            Icon(Icons.notifications_off_rounded, size: 48, color: AppTheme.textMuted),
                                            SizedBox(height: 16),
                                            Text('Aucune nouvelle notification', style: TextStyle(color: AppTheme.textMuted, fontSize: 16)),
                                          ],
                                        ),
                                      ),
                                    )
                                  else
                                    ...alerts.take(5).map((a) => ListTile(
                                          contentPadding: EdgeInsets.zero,
                                          leading: const CircleAvatar(
                                            backgroundColor: Color(0x1A0284C7),
                                            child: Icon(Icons.notifications_active_rounded, color: AppTheme.primary, size: 18),
                                          ),
                                          title: Text((a['title'] ?? '').toString(), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                                          subtitle: Text((a['desc'] ?? '').toString(), style: const TextStyle(fontSize: 12)),
                                        )),
                                  const SizedBox(height: 12),
                                ],
                              ),
                            ),
                          );
                        },
                        child: Container(
                          width: 48,
                          height: 48,
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.2),
                            borderRadius: BorderRadius.circular(14),
                          ),
                          child: const Icon(Icons.notifications_outlined, color: Colors.white, size: 22),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 24),

                  // Quick stats row
                  patients.when(
                    data: (list) => Row(
                      children: [
                        _StatChip(
                          icon: Icons.people_rounded,
                          label: '${list.length}',
                          sub: 'Patients',
                        ),
                        const SizedBox(width: 12),
                        _StatChip(
                          icon: Icons.history_edu_rounded,
                          label: '${history.value?.length ?? 0}',
                          sub: 'Consultations',
                        ),
                        const SizedBox(width: 12),
                        const _StatChip(
                          icon: Icons.psychology_rounded,
                          label: '✓',
                          sub: 'IA Active',
                        ),
                      ],
                    ),
                    loading: () => const SizedBox(),
                    error: (_, __) => const SizedBox(),
                  ),
                ],
              ),
            ).animate().fadeIn(duration: 400.ms),
          ),

          SliverPadding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 120),
            sliver: SliverList(
              delegate: SliverChildListDelegate([

                // ── AI Diagnosis Card ───────────────────────────────────────
                _AiDiagnosisCard(context: context),
                const SizedBox(height: 20),

                // ── Modules Cliniques ────────────────────────────────────────
                Text(
                  'Modules cliniques',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: Theme.of(context).textTheme.bodyLarge?.color,
                  ),
                ),
                const SizedBox(height: 12),
                GridView.count(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisCount: 2,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 2.1,
                  children: [
                    _QuickModuleCard(
                      icon: Icons.biotech_rounded,
                      label: 'Examens',
                      count: stats.value?.examens ?? 0,
                      color: AppTheme.primary,
                      onTap: () => context.push('/examens'),
                    ),
                    _QuickModuleCard(
                      icon: Icons.medication_rounded,
                      label: 'Ordonnances',
                      count: stats.value?.ordonnances ?? 0,
                      color: const Color(0xFF0EA5E9),
                      onTap: () => context.push('/ordonnances'),
                    ),
                    _QuickModuleCard(
                      icon: Icons.calendar_month_rounded,
                      label: 'Rendez-vous',
                      count: stats.value?.rendezvous ?? 0,
                      color: AppTheme.accent,
                      onTap: () => context.push('/rendez-vous'),
                    ),
                    _QuickModuleCard(
                      icon: Icons.document_scanner_rounded,
                      label: 'Scanner IA',
                      count: null,
                      color: AppTheme.success,
                      onTap: () => context.push('/scanner'),
                    ),
                    _QuickModuleCard(
                      icon: Icons.smart_toy_rounded,
                      label: 'Assistant IA',
                      count: null,
                      color: const Color(0xFF6366F1),
                      onTap: () => context.push('/assistant'),
                    ),
                  ],
                ),
                const SizedBox(height: 24),

                // ── Section Title ────────────────────────────────────────────
                Text(
                  Tr.get(ref.watch(localeProvider), 'recent_consults'),
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: Theme.of(context).textTheme.bodyLarge?.color,
                  ),
                ),
                const SizedBox(height: 12),

                // ── Recent consultations ─────────────────────────────────────
                ...(history.value ?? []).take(3).map((c) => _ConsultationCard(record: c)),
              ]),
            ),
          ),
        ],
      ),
    );
  }
}

// ── AI Card ───────────────────────────────────────────────────────────────────

class _AiDiagnosisCard extends StatelessWidget {
  final BuildContext context;
  const _AiDiagnosisCard({required this.context});

  @override
  Widget build(BuildContext _) => GestureDetector(
        onTap: () => context.push('/diagnosis'),
        child: Container(
          decoration: BoxDecoration(
            gradient: AppTheme.aiGradient,
            borderRadius: BorderRadius.circular(24),
            boxShadow: [
              BoxShadow(
                color: AppTheme.accent.withValues(alpha: 0.35),
                blurRadius: 24,
                offset: const Offset(0, 8),
              ),
            ],
          ),
          padding: const EdgeInsets.all(24),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.2),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: const Text(
                        '⚡  Alimenté par l\'IA',
                        style: TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.w600),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Diagnostic IA\nRapide',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        height: 1.2,
                      ),
                    ),
                    const SizedBox(height: 8),
                    const Text(
                      'Sélectionnez des symptômes et obtenez des prédictions instantanées basées sur ML',
                      style: TextStyle(color: Colors.white70, fontSize: 13),
                    ),
                    const SizedBox(height: 20),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Text(
                        'Lancer →',
                        style: TextStyle(
                          color: AppTheme.accent,
                          fontWeight: FontWeight.w800,
                          fontSize: 14,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 16),
              const Icon(Icons.psychology_rounded, color: Colors.white, size: 80),
            ],
          ),
        ).animate().slideX(begin: -0.1, delay: 200.ms).fadeIn(),
      );
}

// ── Stat chip ────────────────────────────────────────────────────────────────

class _StatChip extends StatelessWidget {
  final IconData icon;
  final String label;
  final String sub;
  const _StatChip({required this.icon, required this.label, required this.sub});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.15),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: Colors.white.withValues(alpha: 0.3)),
        ),
        child: Row(
          children: [
            Icon(icon, color: Colors.white, size: 16),
            const SizedBox(width: 6),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.w800)),
                Text(sub, style: const TextStyle(color: Colors.white70, fontSize: 10)),
              ],
            ),
          ],
        ),
      );
}

// ── Consultation Card ─────────────────────────────────────────────────────────

class _ConsultationCard extends StatelessWidget {
  final ConsultationRecord record;
  const _ConsultationCard({required this.record});

  @override
  Widget build(BuildContext context) {
    final confColor = record.confidence >= 85
        ? AppTheme.success
        : record.confidence >= 65
            ? AppTheme.warning
            : AppTheme.error;

    final card = Container(
      margin: const EdgeInsets.only(bottom: 12),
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
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: AppTheme.primary.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(Icons.person_rounded, color: AppTheme.primary, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(record.patientName,
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: AppTheme.textPrimary)),
                const SizedBox(height: 2),
                Text(record.predictedDisease,
                    style: const TextStyle(fontSize: 13, color: AppTheme.textSecond)),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: confColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  '${record.confidence.toStringAsFixed(0)}%',
                  style: TextStyle(color: confColor, fontWeight: FontWeight.w700, fontSize: 12),
                ),
              ),
            ],
          ),
        ],
      ),
    ).animate().slideX(begin: 0.1).fadeIn();

    return GestureDetector(
      onTap: () => context.push('/consultation/${record.id}'),
      child: card,
    );
  }
}

class _QuickModuleCard extends StatelessWidget {
  final IconData icon;
  final String label;
  final int? count;
  final Color color;
  final VoidCallback onTap;

  const _QuickModuleCard({
    required this.icon,
    required this.label,
    this.count,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: Theme.of(context).colorScheme.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppTheme.border),
          boxShadow: AppTheme.cardShadow,
        ),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, color: color, size: 20),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (count != null)
                    Text(
                      '$count élément${count! > 1 ? 's' : ''}',
                      style: const TextStyle(color: AppTheme.textMuted, fontSize: 11),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
