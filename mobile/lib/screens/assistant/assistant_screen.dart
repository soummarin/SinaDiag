import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../config/app_theme.dart';
import '../../models/models.dart';
import '../../providers/providers.dart';

class _ChatEntry {
  final bool isUser;
  final String text;
  final List<String> symptoms;
  final List<PredictionResult> predictions;
  final List<SymptomExplanation> explanations;
  final RagClinicalContext? ragContext;
  final String? report;
  final bool isError;

  const _ChatEntry({
    required this.isUser,
    required this.text,
    this.symptoms = const [],
    this.predictions = const [],
    this.explanations = const [],
    this.ragContext,
    this.report,
    this.isError = false,
  });

  _ChatEntry copyWith({String? report}) => _ChatEntry(
        isUser: isUser,
        text: text,
        symptoms: symptoms,
        predictions: predictions,
        explanations: explanations,
        ragContext: ragContext,
        report: report ?? this.report,
        isError: isError,
      );
}

class AssistantScreen extends ConsumerStatefulWidget {
  const AssistantScreen({super.key});

  @override
  ConsumerState<AssistantScreen> createState() => _AssistantScreenState();
}

class _AssistantScreenState extends ConsumerState<AssistantScreen> {
  final _inputCtrl = TextEditingController();
  final _scrollCtrl = ScrollController();
  final List<_ChatEntry> _messages = [
    const _ChatEntry(
      isUser: false,
      text:
          'Bonjour ! Décrivez les symptômes du patient en français ou en anglais.\n'
          'SinaDiag extrait automatiquement les symptômes (NLP), prédit les pathologies (RF + XAI) et interroge le référentiel clinique RAG.',
    ),
  ];

  bool _sending = false;
  String? _activeProvider;

  static const _quickPrompts = [
    'Fièvre élevée, toux persistante et fatigue depuis 3 jours.',
    'Douleur thoracique, essoufflement et palpitations.',
    'Nausées, vomissements, peau jaune et urines foncées.',
    'Faim excessive, polyurie, vision floue et perte de poids.',
  ];

  @override
  void initState() {
    super.initState();
    _loadStatus();
  }

  @override
  void dispose() {
    _inputCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadStatus() async {
    final token = ref.read(authProvider).token;
    if (token == null || token.isEmpty) return;
    try {
      final st = await ref.read(apiServiceProvider).getAiStatus(token: token);
      if (mounted) {
        setState(() => _activeProvider = st['active_provider']?.toString());
      }
    } catch (_) {
      // Optional status badge
    }
  }

  Future<void> _send(String rawText) async {
    final text = rawText.trim();
    if (text.isEmpty || _sending) return;
    final token = ref.read(authProvider).token;
    if (token == null || token.isEmpty) return;

    _inputCtrl.clear();
    setState(() {
      _messages.add(_ChatEntry(isUser: true, text: text));
      _sending = true;
    });
    _scrollToEnd();

    final api = ref.read(apiServiceProvider);
    try {
      final extract = await api.extractSymptoms(token: token, text: text);
      final syms = (extract['detected_symptoms'] as List<dynamic>? ?? [])
          .map((e) => e.toString())
          .toList();

      if (syms.isEmpty) {
        final chat = await api.aiChat(token: token, message: text);
        final refs = (chat['rag_references'] as List<dynamic>? ?? [])
            .whereType<Map>()
            .map((e) => RagClinicalContext.fromJson(Map<String, dynamic>.from(e)))
            .toList();
        setState(() {
          _messages.add(_ChatEntry(
            isUser: false,
            text: (chat['reply'] ?? '').toString(),
            ragContext: refs.isNotEmpty ? refs.first : null,
          ));
        });
      } else {
        final diag = await api.predict(syms, token: token);
        final top = diag.predictions.isNotEmpty ? diag.predictions.first : null;
        var reply =
            'NLP (${extract['method']}) : ${syms.length} symptôme(s) détecté(s).\n'
            'Hypothèse principale : ${top?.disease ?? "Indéterminé"} (${top?.confidence.toStringAsFixed(1) ?? 0}%).';
        try {
          final commentary = await api.aiChat(
            token: token,
            message: text,
            context: 'diagnosis_commentary',
            topDiagnosis: top?.disease,
            symptoms: syms,
          );
          reply = '$reply\n\n${commentary['reply']}';
        } catch (_) {}

        setState(() {
          _messages.add(_ChatEntry(
            isUser: false,
            text: reply,
            symptoms: syms,
            predictions: diag.predictions,
            explanations: diag.explanations,
            ragContext: diag.ragContext,
          ));
        });
      }
    } catch (e) {
      setState(() {
        _messages.add(_ChatEntry(isUser: false, text: 'Erreur : $e', isError: true));
      });
    } finally {
      if (mounted) {
        setState(() => _sending = false);
        _scrollToEnd();
      }
    }
  }

  Future<void> _generateReport(int index) async {
    final msg = _messages[index];
    final token = ref.read(authProvider).token;
    if (token == null || msg.predictions.isEmpty) return;

    try {
      final res = await ref.read(apiServiceProvider).generateAiReport(
            token: token,
            symptoms: msg.symptoms,
            topDiagnosis: msg.predictions.first.disease,
            predictions: msg.predictions,
          );
      if (!mounted) return;
      setState(() {
        _messages[index] = msg.copyWith(report: (res['report'] ?? '').toString());
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Erreur rapport : $e'), backgroundColor: AppTheme.error),
        );
      }
    }
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollCtrl.hasClients) {
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent + 120,
          duration: const Duration(milliseconds: 250),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        backgroundColor: AppTheme.primary,
        iconTheme: const IconThemeData(color: Colors.white),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Assistant IA Clinique',
              style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, fontSize: 17),
            ),
            if (_activeProvider != null)
              Text(
                _activeProvider!,
                style: const TextStyle(color: Colors.white70, fontSize: 11),
              ),
          ],
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView.builder(
              controller: _scrollCtrl,
              padding: const EdgeInsets.all(16),
              itemCount: _messages.length,
              itemBuilder: (ctx, i) => _buildBubble(i, _messages[i]),
            ),
          ),
          if (_messages.length <= 2)
            SizedBox(
              height: 44,
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                scrollDirection: Axis.horizontal,
                itemCount: _quickPrompts.length,
                separatorBuilder: (_, __) => const SizedBox(width: 8),
                itemBuilder: (_, idx) => ActionChip(
                  label: Text(_quickPrompts[idx], style: const TextStyle(fontSize: 11)),
                  onPressed: _sending ? null : () => _send(_quickPrompts[idx]),
                ),
              ),
            ),
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _inputCtrl,
                      onSubmitted: _send,
                      enabled: !_sending,
                      decoration: InputDecoration(
                        hintText: 'Décrivez les symptômes du patient…',
                        filled: true,
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    height: 48,
                    width: 48,
                    child: ElevatedButton(
                      onPressed: _sending ? null : () => _send(_inputCtrl.text),
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.primary,
                        padding: EdgeInsets.zero,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                      ),
                      child: _sending
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                            )
                          : const Icon(Icons.send_rounded, color: Colors.white, size: 20),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBubble(int index, _ChatEntry msg) {
    return Align(
      alignment: msg.isUser ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
        constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.85),
        decoration: BoxDecoration(
          color: msg.isUser
              ? AppTheme.primary
              : msg.isError
                  ? AppTheme.error.withValues(alpha: 0.1)
                  : Theme.of(context).colorScheme.surface,
          borderRadius: BorderRadius.circular(16),
          border: msg.isUser ? null : Border.all(color: AppTheme.border),
          boxShadow: AppTheme.cardShadow,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              msg.text,
              style: TextStyle(
                color: msg.isUser ? Colors.white : null,
                fontSize: 13.5,
                height: 1.4,
              ),
            ),
            if (msg.symptoms.isNotEmpty) ...[
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: msg.symptoms
                    .map((s) => Chip(
                          label: Text(s.replaceAll('_', ' '), style: const TextStyle(fontSize: 11)),
                          visualDensity: VisualDensity.compact,
                        ))
                    .toList(),
              ),
            ],
            if (msg.predictions.isNotEmpty) ...[
              const SizedBox(height: 10),
              const Text('Hypothèses diagnostiques', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
              const SizedBox(height: 6),
              ...msg.predictions.take(4).map((p) => Padding(
                    padding: const EdgeInsets.only(bottom: 6),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(child: Text(p.disease, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600))),
                            Text('${p.confidence.toStringAsFixed(1)}%', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.primary)),
                          ],
                        ),
                        const SizedBox(height: 3),
                        LinearProgressIndicator(value: (p.confidence / 100).clamp(0.0, 1.0), minHeight: 5),
                      ],
                    ),
                  )),
            ],
            if (msg.explanations.isNotEmpty) ...[
              const SizedBox(height: 8),
              const Text('Explicabilité XAI', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
              const SizedBox(height: 4),
              Wrap(
                spacing: 6,
                runSpacing: 4,
                children: msg.explanations.take(4).map((exp) => Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppTheme.accent.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        '${exp.label} (${exp.deltaConfidence >= 0 ? "+" : ""}${exp.deltaConfidence.toStringAsFixed(1)}%)',
                        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600),
                      ),
                    )).toList(),
              ),
            ],
            if (msg.ragContext != null) ...[
              const SizedBox(height: 10),
              Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: AppTheme.success.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'RAG · ${msg.ragContext!.specialty}',
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 11.5, color: AppTheme.success),
                    ),
                    const SizedBox(height: 4),
                    Text('Examens : ${msg.ragContext!.recommendedExams.join(" · ")}', style: const TextStyle(fontSize: 11.5)),
                    const SizedBox(height: 2),
                    Text('Drapeaux rouges : ${msg.ragContext!.redFlags.join(" · ")}', style: const TextStyle(fontSize: 11.5, color: AppTheme.error)),
                  ],
                ),
              ),
            ],
            if (msg.predictions.isNotEmpty && msg.report == null) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () => _generateReport(index),
                icon: const Icon(Icons.description_outlined, size: 16),
                label: const Text('Générer rapport IA', style: TextStyle(fontSize: 12)),
              ),
            ],
            if (msg.report != null) ...[
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: msg.report!));
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Rapport copié dans le presse-papiers')),
                  );
                },
                icon: const Icon(Icons.copy_rounded, size: 16),
                label: const Text('Copier le rapport', style: TextStyle(fontSize: 12)),
              ),
              const SizedBox(height: 6),
              Text(msg.report!, style: const TextStyle(fontFamily: 'monospace', fontSize: 11)),
            ],
          ],
        ),
      ),
    );
  }
}
