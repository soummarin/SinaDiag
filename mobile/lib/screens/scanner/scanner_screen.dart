import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_animate/flutter_animate.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:image_picker/image_picker.dart';
import '../../config/app_theme.dart';
import '../../providers/providers.dart';

class ScannerScreen extends ConsumerStatefulWidget {
  const ScannerScreen({super.key});

  @override
  ConsumerState<ScannerScreen> createState() => _ScannerScreenState();
}

class _ScannerScreenState extends ConsumerState<ScannerScreen> {
  XFile? _image;
  final _picker = ImagePicker();
  bool _isAnalyzing = false;
  bool _isUploading = false;
  Map<String, dynamic>? _predictionResult;

  // ── Image selection ───────────────────────────────────────────────────────
  Future<void> _pickImage(ImageSource source) async {
    try {
      final pickedFile = await _picker.pickImage(
        source: source,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 90,
      );
      if (pickedFile != null) {
        setState(() {
          _image = pickedFile;
          _predictionResult = null;
        });
      }
    } catch (e) {
      if (mounted) {
        _showSnackBar('Erreur sélection image: $e', isError: true);
      }
    }
  }

  // ── Send for analysis ─────────────────────────────────────────────────────
  Future<void> _analyzeImage() async {
    if (_image == null) return;
    setState(() {
      _isAnalyzing = true;
      _predictionResult = null;
    });
    try {
      final api = ref.read(apiServiceProvider);
      final token = ref.read(authProvider).token;
      final result = await api.predictImage(_image!, token: token);
      if (mounted) {
        setState(() => _predictionResult = result);
      }
    } catch (e) {
      if (mounted) {
        _showSnackBar('Erreur analyse: $e', isError: true);
      }
    } finally {
      if (mounted) setState(() => _isAnalyzing = false);
    }
  }

  // ── Contribute to dataset ─────────────────────────────────────────────────
  Future<void> _uploadToDataset() async {
    if (_image == null) return;

    final labelCtrl = TextEditingController();
    final bool? submit = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Text('Contribuer au Dataset', style: TextStyle(fontWeight: FontWeight.w700)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text(
              'Indiquez le vrai diagnostic associé à cette image pour améliorer le modèle.',
              style: TextStyle(color: AppTheme.textSecond, fontSize: 13, height: 1.4),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: labelCtrl,
              decoration: const InputDecoration(
                labelText: 'Diagnostic réel (Label)',
                hintText: 'ex: pneumonie',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Annuler', style: TextStyle(color: AppTheme.textMuted)),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary),
            child: const Text('Envoyer', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );

    if (submit != true || labelCtrl.text.trim().isEmpty) return;

    setState(() => _isUploading = true);
    try {
      final api = ref.read(apiServiceProvider);
      final token = ref.read(authProvider).token;
      await api.uploadToDataset(_image!, labelCtrl.text.trim(), token: token);
      if (mounted) {
        _showSnackBar('Merci ! Image ajoutée au dataset.', isError: false);
      }
    } catch (e) {
      if (mounted) {
        _showSnackBar('Erreur contribution dataset: $e', isError: true);
      }
    } finally {
      if (mounted) setState(() => _isUploading = false);
    }
  }

  void _showSnackBar(String message, {required bool isError}) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(message),
      backgroundColor: isError ? AppTheme.error : AppTheme.success,
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final modelInfoAsync = ref.watch(modelInfoProvider);

    return Scaffold(
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      appBar: AppBar(
        title: const Text('Scanner IA Médical', style: TextStyle(fontWeight: FontWeight.w700)),
        centerTitle: true,
        actions: [
          if (_image != null)
            IconButton(
              icon: _isUploading
                  ? const SizedBox(
                      width: 20, height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.cloud_upload_rounded),
              onPressed: _isUploading || _isAnalyzing ? null : _uploadToDataset,
              tooltip: 'Contribuer au dataset',
            ),
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // ── Model status banner ─────────────────────────────────────
            modelInfoAsync.when(
              loading: () => const _StatusBanner(
                icon: Icons.hourglass_top_rounded,
                color: AppTheme.warning,
                title: 'Vérification du modèle…',
                subtitle: null,
              ),
              error: (_, __) => const _StatusBanner(
                icon: Icons.cloud_off_rounded,
                color: AppTheme.error,
                title: 'Impossible de contacter le serveur',
                subtitle: 'Vérifiez l\'URL du backend dans les paramètres.',
              ),
              data: (info) => info.visionModelReady
                  ? _StatusBanner(
                      icon: Icons.check_circle_rounded,
                      color: AppTheme.success,
                      title: 'Modèle Vision disponible',
                      subtitle: info.visionClasses.isNotEmpty
                          ? 'Classes: ${info.visionClasses.take(3).join(", ")}…'
                          : 'Modèle prêt pour l\'analyse.',
                    )
                  : const _StatusBanner(
                      icon: Icons.warning_amber_rounded,
                      color: AppTheme.warning,
                      title: 'Modèle Vision non disponible',
                      subtitle:
                          'Le modèle de vision CNN n\'est pas encore entraîné. '
                          'Vous pouvez contribuer en ajoutant des images labelisées via le bouton ↑.',
                    ),
            ),
            const SizedBox(height: 16),

            // ── Medical disclaimer ──────────────────────────────────────
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.amber.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.amber.withValues(alpha: 0.5)),
              ),
              child: const Row(
                children: [
                  Icon(Icons.info_outline_rounded, color: Colors.amber, size: 18),
                  SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Les résultats sont un support décisionnel. Ils ne remplacent pas le diagnostic médical.',
                      style: TextStyle(fontSize: 12, color: AppTheme.textSecond, height: 1.4),
                    ),
                  ),
                ],
              ),
            ).animate().fadeIn(delay: 100.ms),

            const SizedBox(height: 16),

            // ── Image preview ────────────────────────────────────────────
            GestureDetector(
              onTap: () => _pickImage(ImageSource.gallery),
              child: Container(
                height: 280,
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: _image != null ? AppTheme.primary.withValues(alpha: 0.5) : AppTheme.border,
                    width: _image != null ? 2 : 1,
                  ),
                ),
                child: _image != null
                    ? ClipRRect(
                        borderRadius: BorderRadius.circular(15),
                        child: kIsWeb
                            ? Image.network(_image!.path, fit: BoxFit.cover)
                            : Image.file(File(_image!.path), fit: BoxFit.cover),
                      )
                    : const Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.add_photo_alternate_rounded, size: 48, color: AppTheme.textMuted),
                          SizedBox(height: 12),
                          Text('Appuyez pour sélectionner une image', style: TextStyle(color: AppTheme.textMuted)),
                          SizedBox(height: 4),
                          Text('JPG, PNG — max 10 MB', style: TextStyle(color: AppTheme.textMuted, fontSize: 12)),
                        ],
                      ),
              ),
            ).animate().fadeIn(delay: 200.ms),

            const SizedBox(height: 16),

            // ── Pick buttons ─────────────────────────────────────────────
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _isAnalyzing ? null : () => _pickImage(ImageSource.camera),
                    icon: const Icon(Icons.camera_alt_rounded),
                    label: const Text('Caméra'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      foregroundColor: AppTheme.primary,
                      side: const BorderSide(color: AppTheme.primary),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _isAnalyzing ? null : () => _pickImage(ImageSource.gallery),
                    icon: const Icon(Icons.photo_library_rounded),
                    label: const Text('Galerie'),
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      foregroundColor: AppTheme.primary,
                      side: const BorderSide(color: AppTheme.primary),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ),
              ],
            ).animate().fadeIn(delay: 250.ms),

            const SizedBox(height: 20),

            // ── Analyze button ───────────────────────────────────────────
            if (_image != null)
              modelInfoAsync.when(
                loading: () => const SizedBox.shrink(),
                error: (_, __) => const SizedBox.shrink(),
                data: (info) => ElevatedButton(
                  onPressed: (info.visionModelReady && !_isAnalyzing) ? _analyzeImage : null,
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    backgroundColor: info.visionModelReady ? AppTheme.primary : AppTheme.border,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                  child: _isAnalyzing
                      ? const Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            SizedBox(
                              height: 20, width: 20,
                              child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                            ),
                            SizedBox(width: 12),
                            Text('Analyse en cours…', style: TextStyle(fontSize: 16)),
                          ],
                        )
                      : Text(
                          info.visionModelReady
                              ? 'Lancer l\'Analyse IA'
                              : 'Modèle indisponible',
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                        ),
                ),
              ).animate().fadeIn(delay: 300.ms),

            const SizedBox(height: 24),

            // ── Results ──────────────────────────────────────────────────
            if (_predictionResult != null) _buildResults(_predictionResult!),
          ],
        ),
      ),
    );
  }

  Widget _buildResults(Map<String, dynamic> result) {
    final modelAvailable = result['model_available'] as bool? ?? false;

    if (!modelAvailable) {
      final disclaimer = result['disclaimer']?.toString() ??
          result['message']?.toString() ??
          'Modèle Vision non disponible sur ce serveur.';
      final imgInfo = result['image_info'] as Map<String, dynamic>?;
      final format = imgInfo?['format']?.toString().toUpperCase() ?? '';
      final sizeBytes = imgInfo?['size_bytes'];
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppTheme.warning.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: AppTheme.warning.withValues(alpha: 0.35)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.info_outline_rounded, color: AppTheme.warning),
                SizedBox(width: 8),
                Text(
                  'Image validée — Inférence IA indisponible',
                  style: TextStyle(fontWeight: FontWeight.w700, color: AppTheme.warning),
                ),
              ],
            ),
            if (format.isNotEmpty) ...[
              const SizedBox(height: 8),
              Text(
                'Format vérifié : $format${sizeBytes != null ? ' • ${(sizeBytes / 1024).toStringAsFixed(1)} Ko' : ''}',
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
              ),
            ],
            const SizedBox(height: 8),
            Text(
              disclaimer,
              style: const TextStyle(color: AppTheme.textSecond, fontSize: 13, height: 1.4),
            ),
          ],
        ),
      ).animate().fadeIn();
    }

    final predictions = result['predictions'] as List? ?? [];
    final disclaimer = result['disclaimer'] as String? ?? '';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Résultats de l\'analyse',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: AppTheme.primary.withValues(alpha: 0.05),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: AppTheme.primary.withValues(alpha: 0.2)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              ...predictions.map((p) {
                final confidence = (p['confidence'] as num).toDouble();
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(p['disease'] ?? '',
                              style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14)),
                          Text('${confidence.toStringAsFixed(1)}%',
                              style: TextStyle(
                                fontWeight: FontWeight.w700,
                                fontSize: 14,
                                color: confidence >= 75 ? AppTheme.success : AppTheme.warning,
                              )),
                        ],
                      ),
                      const SizedBox(height: 6),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(
                          value: confidence / 100,
                          minHeight: 6,
                          backgroundColor: AppTheme.border,
                          valueColor: AlwaysStoppedAnimation<Color>(
                            confidence >= 75 ? AppTheme.success : AppTheme.warning,
                          ),
                        ),
                      ),
                    ],
                  ),
                );
              }),
              if (disclaimer.isNotEmpty) ...[
                const Divider(color: AppTheme.border),
                const SizedBox(height: 8),
                Text(
                  disclaimer,
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppTheme.textMuted,
                    fontStyle: FontStyle.italic,
                    height: 1.4,
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    ).animate().fadeIn();
  }
}

// ── Status banner widget ───────────────────────────────────────────────────────
class _StatusBanner extends StatelessWidget {
  final IconData icon;
  final Color color;
  final String title;
  final String? subtitle;

  const _StatusBanner({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: color.withValues(alpha: 0.3)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color, size: 22),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: TextStyle(fontWeight: FontWeight.w700, color: color, fontSize: 14)),
                  if (subtitle != null) ...[
                    const SizedBox(height: 4),
                    Text(subtitle!, style: const TextStyle(fontSize: 12, color: AppTheme.textSecond, height: 1.4)),
                  ],
                ],
              ),
            ),
          ],
        ),
      ).animate().fadeIn();
}
