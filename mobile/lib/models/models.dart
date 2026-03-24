// ─── Data Models ─────────────────────────────────────────────────────────────
import 'package:equatable/equatable.dart';

// ─── User / Auth ─────────────────────────────────────────────────────────────

class UserModel extends Equatable {
  final String id;
  final String fullName;
  final String email;
  final String role;

  const UserModel({
    required this.id,
    required this.fullName,
    required this.email,
    required this.role,
  });

  factory UserModel.fromJson(Map<String, dynamic> json) => UserModel(
        id:       json['id']        ?? '',
        fullName: json['full_name'] ?? json['fullName'] ?? '',
        email:    json['email']     ?? '',
        role:     json['role']      ?? '',
      );

  Map<String, dynamic> toJson() => {
        'id':        id,
        'full_name': fullName,
        'email':     email,
        'role':      role,
      };

  String get firstName => fullName.split(' ').first;

  @override
  List<Object?> get props => [id, email];
}

// ─── Symptom ──────────────────────────────────────────────────────────────────

class SymptomModel extends Equatable {
  final String key;
  final String label;

  const SymptomModel({required this.key, required this.label});

  factory SymptomModel.fromJson(Map<String, dynamic> json) => SymptomModel(
        key:   json['key']   ?? '',
        label: json['label'] ?? '',
      );

  @override
  List<Object?> get props => [key];
}

// ─── Prediction ───────────────────────────────────────────────────────────────

class PredictionResult extends Equatable {
  final String disease;
  final double confidence;
  final int rank;

  const PredictionResult({
    required this.disease,
    required this.confidence,
    required this.rank,
  });

  factory PredictionResult.fromJson(Map<String, dynamic> json) =>
      PredictionResult(
        disease:    (json['disease']    ?? '').toString(),
        confidence: (json['confidence'] ?? 0.0).toDouble(),
        rank:       (json['rank']       ?? 0).toInt(),
      );

  @override
  List<Object?> get props => [disease, rank];
}

class DiagnosisResponse extends Equatable {
  final List<PredictionResult> predictions;
  final String modelVersion;
  final int activeSymptoms;
  final String disclaimer;

  const DiagnosisResponse({
    required this.predictions,
    required this.modelVersion,
    required this.activeSymptoms,
    required this.disclaimer,
  });

  factory DiagnosisResponse.fromJson(Map<String, dynamic> json) =>
      DiagnosisResponse(
        predictions:   (json['predictions'] as List<dynamic>? ?? [])
            .map((e) => PredictionResult.fromJson(e as Map<String, dynamic>))
            .toList(),
        modelVersion:  json['model_version']   ?? '',
        activeSymptoms: json['active_symptoms'] ?? 0,
        disclaimer:    json['disclaimer']      ?? '',
      );

  @override
  List<Object?> get props => [predictions, modelVersion];
}

// ─── Patient ──────────────────────────────────────────────────────────────────

class PatientModel extends Equatable {
  final String id;
  final String nom;
  final String? prenom;
  final int? age;
  final String? statut;
  final String? derniereConsultation;
  final String? type;
  final String? email;
  final String? telephone;

  const PatientModel({
    required this.id,
    required this.nom,
    this.prenom,
    this.age,
    this.statut,
    this.derniereConsultation,
    this.type,
    this.email,
    this.telephone,
  });

  factory PatientModel.fromJson(Map<String, dynamic> json) => PatientModel(
        id:                   json['id']                   ?? '',
        nom:                  json['nom']                  ?? '',
        prenom:               json['prenom'],
        age:                  json['age'] != null ? (json['age'] as num).toInt() : null,
        statut:               json['statut'],
        derniereConsultation: json['derniereConsultation'],
        type:                 json['type'],
        email:                json['email'],
        telephone:            json['telephone'],
      );

  String get fullName => prenom != null && prenom!.isNotEmpty
      ? '$prenom $nom'
      : nom;

  @override
  List<Object?> get props => [id];
}

// ─── Consultation History (local mock) ───────────────────────────────────────

class ConsultationRecord extends Equatable {
  final String id;
  final String patientName;
  final String predictedDisease;
  final double confidence;
  final DateTime date;
  final List<String> symptoms;

  const ConsultationRecord({
    required this.id,
    required this.patientName,
    required this.predictedDisease,
    required this.confidence,
    required this.date,
    required this.symptoms,
  });

  @override
  List<Object?> get props => [id];
}
