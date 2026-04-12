import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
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
  bool _isLoading = false;
  Map<String, dynamic>? _predictionResult;

  Future<void> _pickImage(ImageSource source) async {
    try {
      final pickedFile = await _picker.pickImage(source: source);
      if (pickedFile != null) {
        setState(() {
          _image = pickedFile;
          _predictionResult = null; // reset
        });
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Erreur: $e')));
    }
  }

  Future<void> _analyzeImage() async {
    if (_image == null) return;
    setState(() => _isLoading = true);

    try {
      final api = ref.read(apiServiceProvider);
      final token = ref.read(authProvider).token;
      final result = await api.predictImage(_image!, token: token);
      
      setState(() {
        _predictionResult = result;
      });
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Erreur analyse: $e'),
          backgroundColor: Colors.red,
        ));
      }
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _uploadDataset() async {
    if (_image == null) return;
    
    // Quick dialog to ask for the label 
    final labelCtrl = TextEditingController();
    final bool? submit = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Contribuer au Dataset'),
        content: TextField(
          controller: labelCtrl,
          decoration: const InputDecoration(labelText: 'Vrai Diagnostic (Label)'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Envoyer')),
        ],
      )
    );

    if (submit == true && labelCtrl.text.isNotEmpty) {
      setState(() => _isLoading = true);
      try {
         final api = ref.read(apiServiceProvider);
         final token = ref.read(authProvider).token;
         await api.uploadToDataset(_image!, labelCtrl.text, token: token);
         if (mounted) {
           ScaffoldMessenger.of(context).showSnackBar(const SnackBar(
              content: Text('Merci ! Image ajoutée au dataset.'),
              backgroundColor: Colors.green,
           ));
         }
      } catch(e) {
         if (mounted) {
           ScaffoldMessenger.of(context).showSnackBar(SnackBar(
              content: Text('Erreur upload dataset: $e'),
              backgroundColor: Colors.red,
           ));
         }
      } finally {
         if (mounted) setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Scanner IA Medical'),
        actions: [
          if (_image != null)
             IconButton(
               icon: const Icon(Icons.cloud_upload_rounded),
               onPressed: _isLoading ? null : _uploadDataset,
               tooltip: 'Ajouter au Dataset',
             )
        ],
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            // Image Preview
            Container(
              height: 300,
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.grey[200],
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.grey[400]!),
              ),
              child: _image != null
                  ? ClipRRect(
                      borderRadius: BorderRadius.circular(16),
                      child: kIsWeb
                          ? Image.network(_image!.path, fit: BoxFit.cover)
                          : Image.file(File(_image!.path), fit: BoxFit.cover),
                    )
                  : const Center(
                      child: Text('Aucune image sélectionnée', style: TextStyle(color: Colors.grey)),
                    ),
            ),
            const SizedBox(height: 20),
            
            // Camera / Gallery Buttons
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                ElevatedButton.icon(
                  onPressed: _isLoading ? null : () => _pickImage(ImageSource.camera),
                  icon: const Icon(Icons.camera_alt),
                  label: const Text('Caméra'),
                  style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary, foregroundColor: Colors.white),
                ),
                ElevatedButton.icon(
                  onPressed: _isLoading ? null : () => _pickImage(ImageSource.gallery),
                  icon: const Icon(Icons.photo_library),
                  label: const Text('Galerie'),
                ),
              ],
            ),
            
            const SizedBox(height: 30),
            
            // Analyze Button
            if (_image != null)
              SizedBox(
                width: double.infinity,
                child: ElevatedButton(
                  onPressed: _isLoading ? null : _analyzeImage,
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(vertical: 16),
                    backgroundColor: Colors.indigo,
                    foregroundColor: Colors.white,
                  ),
                  child: _isLoading
                      ? const SizedBox(height: 20, width: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('Lancer l\'Analyse IA', style: TextStyle(fontSize: 16)),
                ),
              ),
              
            const SizedBox(height: 20),
            
            // Results Section
            if (_predictionResult != null && _predictionResult!['predictions'] != null) ...[
               const Text('Résultats (Mock AI)', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
               const SizedBox(height: 10),
               Container(
                 padding: const EdgeInsets.all(16),
                 decoration: BoxDecoration(
                   color: Colors.blue[50],
                   borderRadius: BorderRadius.circular(12),
                   border: Border.all(color: Colors.blue[200]!)
                 ),
                 child: Column(
                   crossAxisAlignment: CrossAxisAlignment.start,
                   children: [
                     ...(_predictionResult!['predictions'] as List).map((p) => Padding(
                       padding: const EdgeInsets.only(bottom: 8.0),
                       child: Row(
                         mainAxisAlignment: MainAxisAlignment.spaceBetween,
                         children: [
                           Text(p['disease'], style: const TextStyle(fontWeight: FontWeight.w600)),
                           Text('${p['confidence']}%', style: TextStyle(color: p['confidence'] > 75 ? Colors.green : Colors.orange, fontWeight: FontWeight.bold)),
                         ],
                       ),
                     )),
                     const SizedBox(height: 10),
                     Text(
                       _predictionResult!['disclaimer'],
                       style: const TextStyle(fontSize: 12, color: Colors.grey, fontStyle: FontStyle.italic),
                     )
                   ],
                 ),
               ),
            ]
          ],
        ),
      ),
    );
  }
}
