// ─── Data Models ─────────────────────────────────────────────────────────────
import 'package:equatable/equatable.dart';

// ─── User / Auth ─────────────────────────────────────────────────────────────

class UserModel extends Equatable {
  final String id;
  final String firstName;
  final String lastName;
  final String fullName;
  final String email;
  final String role;
  final bool isAdmin;
  final bool isActive;
  final String? avatarUrl;
  final bool twoFaEnabled;
  final Map<String, bool> notificationPreferences;

  const UserModel({
    required this.id,
    this.firstName = '',
    this.lastName = '',
    required this.fullName,
    required this.email,
    required this.role,
    this.isAdmin = false,
    this.isActive = true,
    this.avatarUrl,
    this.twoFaEnabled = false,
    this.notificationPreferences = const {
      'email_alerts': true,
      'result_notifications': true,
      'appointment_reminders': true,
      'product_updates': false,
    },
  });

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final fn = (json['firstName'] ?? json['first_name'] ?? '').toString();
    final ln = (json['lastName'] ?? json['last_name'] ?? '').toString();
    final full = (json['full_name'] ?? json['fullName'] ?? '$fn $ln').toString().trim();
    final rawPrefs = json['notification_preferences'];
    final prefs = <String, bool>{
      'email_alerts': true,
      'result_notifications': true,
      'appointment_reminders': true,
      'product_updates': false,
    };
    if (rawPrefs is Map) {
      rawPrefs.forEach((k, v) {
        prefs[k.toString()] = v == true;
      });
    }
    return UserModel(
      id: (json['id'] ?? '').toString(),
      firstName: fn.isNotEmpty ? fn : full.split(' ').first,
      lastName: ln,
      fullName: full,
      email: (json['email'] ?? '').toString(),
      role: (json['role'] ?? 'Médecin').toString(),
      isAdmin: json['is_admin'] == true,
      isActive: json['is_active'] != false,
      avatarUrl: json['avatar_url']?.toString(),
      twoFaEnabled: json['two_fa_enabled'] == true,
      notificationPreferences: prefs,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'firstName': firstName,
        'lastName': lastName,
        'full_name': fullName,
        'email': email,
        'role': role,
        'is_admin': isAdmin,
        'is_active': isActive,
        'avatar_url': avatarUrl,
        'two_fa_enabled': twoFaEnabled,
        'notification_preferences': notificationPreferences,
      };

  UserModel copyWith({
    String? firstName,
    String? lastName,
    String? fullName,
    String? role,
    bool? isAdmin,
    bool? isActive,
    String? avatarUrl,
    bool? twoFaEnabled,
    Map<String, bool>? notificationPreferences,
  }) =>
      UserModel(
        id: id,
        firstName: firstName ?? this.firstName,
        lastName: lastName ?? this.lastName,
        fullName: fullName ?? this.fullName,
        email: email,
        role: role ?? this.role,
        isAdmin: isAdmin ?? this.isAdmin,
        isActive: isActive ?? this.isActive,
        avatarUrl: avatarUrl ?? this.avatarUrl,
        twoFaEnabled: twoFaEnabled ?? this.twoFaEnabled,
        notificationPreferences: notificationPreferences ?? this.notificationPreferences,
      );

  @override
  List<Object?> get props => [id, email, fullName, role, isAdmin, isActive, twoFaEnabled, avatarUrl];
}

// ─── Symptom ──────────────────────────────────────────────────────────────────

class SymptomModel extends Equatable {
  final String key;
  final String label;
  final String category;

  const SymptomModel({required this.key, required this.label, this.category = 'Général'});

  factory SymptomModel.fromJson(Map<String, dynamic> json) => SymptomModel(
        key: (json['key'] ?? '').toString(),
        label: (json['label'] ?? '').toString(),
        category: (json['category'] ?? 'Général').toString(),
      );

  @override
  List<Object?> get props => [key];
}

// ─── Prediction & Model Info ──────────────────────────────────────────────────

class PredictionResult extends Equatable {
  final String disease;
  final double confidence;
  final int rank;

  const PredictionResult({
    required this.disease,
    required this.confidence,
    required this.rank,
  });

  factory PredictionResult.fromJson(Map<String, dynamic> json) => PredictionResult(
        disease: (json['disease'] ?? '').toString(),
        confidence: (json['confidence'] ?? 0.0).toDouble(),
        rank: (json['rank'] ?? 0).toInt(),
      );

  Map<String, dynamic> toJson() => {
        'disease': disease,
        'confidence': confidence,
        'rank': rank,
      };

  @override
  List<Object?> get props => [disease, rank, confidence];
}

class SymptomExplanation {
  final String symptom;
  final String label;
  final double deltaConfidence;
  final double globalImportance;
  final String impact;

  const SymptomExplanation({
    required this.symptom,
    required this.label,
    required this.deltaConfidence,
    required this.globalImportance,
    this.impact = 'neutre',
  });

  factory SymptomExplanation.fromJson(Map<String, dynamic> json) => SymptomExplanation(
        symptom: (json['symptom'] ?? '').toString(),
        label: (json['label'] ?? '').toString(),
        deltaConfidence: ((json['delta_confidence'] ?? 0) as num).toDouble(),
        globalImportance: ((json['global_importance'] ?? 0) as num).toDouble(),
        impact: (json['impact'] ?? 'neutre').toString(),
      );
}

class RagClinicalContext {
  final String disease;
  final double score;
  final String specialty;
  final String summary;
  final List<String> recommendedExams;
  final List<String> redFlags;

  const RagClinicalContext({
    required this.disease,
    this.score = 1.0,
    this.specialty = '',
    this.summary = '',
    this.recommendedExams = const [],
    this.redFlags = const [],
  });

  factory RagClinicalContext.fromJson(Map<String, dynamic> json) => RagClinicalContext(
        disease: (json['disease'] ?? '').toString(),
        score: ((json['score'] ?? 1.0) as num).toDouble(),
        specialty: (json['specialty'] ?? '').toString(),
        summary: (json['summary'] ?? '').toString(),
        recommendedExams: (json['recommended_exams'] as List<dynamic>? ?? [])
            .map((e) => e.toString())
            .toList(),
        redFlags: (json['red_flags'] as List<dynamic>? ?? [])
            .map((e) => e.toString())
            .toList(),
      );
}

class DiagnosisResponse extends Equatable {
  final List<PredictionResult> predictions;
  final String modelVersion;
  final int activeSymptoms;
  final String disclaimer;
  final List<SymptomExplanation> explanations;
  final RagClinicalContext? ragContext;

  const DiagnosisResponse({
    required this.predictions,
    required this.modelVersion,
    required this.activeSymptoms,
    required this.disclaimer,
    this.explanations = const [],
    this.ragContext,
  });

  factory DiagnosisResponse.fromJson(Map<String, dynamic> json) => DiagnosisResponse(
        predictions: (json['predictions'] as List<dynamic>? ?? [])
            .map((e) => PredictionResult.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList(),
        modelVersion: (json['model_version'] ?? '').toString(),
        activeSymptoms: (json['active_symptoms'] ?? 0) as int,
        disclaimer: (json['disclaimer'] ?? '').toString(),
        explanations: (json['explanations'] as List<dynamic>? ?? [])
            .whereType<Map>()
            .map((e) => SymptomExplanation.fromJson(Map<String, dynamic>.from(e)))
            .toList(),
        ragContext: json['rag_context'] is Map
            ? RagClinicalContext.fromJson(Map<String, dynamic>.from(json['rag_context'] as Map))
            : null,
      );

  @override
  List<Object?> get props => [predictions, modelVersion];
}

class ModelInfoModel {
  final bool mlReady;
  final String modelVersion;
  final int symptomCount;
  final int diseaseCount;
  final double? validationAccuracy;
  final double? testingCsvAccuracy;
  final double? deduplicatedCvAccuracy;
  final double? macroF1;
  final bool visionModelReady;
  final List<String> visionClasses;
  final List<String> visionSupportedFormats;

  const ModelInfoModel({
    required this.mlReady,
    required this.modelVersion,
    required this.symptomCount,
    required this.diseaseCount,
    this.validationAccuracy,
    this.testingCsvAccuracy,
    this.deduplicatedCvAccuracy,
    this.macroF1,
    required this.visionModelReady,
    this.visionClasses = const [],
    this.visionSupportedFormats = const ['JPG', 'PNG', 'WebP'],
  });

  factory ModelInfoModel.fromJson(Map<String, dynamic> json) => ModelInfoModel(
        mlReady: json['ml_ready'] == true,
        modelVersion: (json['model_version'] ?? 'RF-v2.0').toString(),
        symptomCount: (json['symptom_count'] ?? 0) as int,
        diseaseCount: (json['disease_count'] ?? 0) as int,
        validationAccuracy: (json['validation_accuracy'] as num?)?.toDouble(),
        testingCsvAccuracy: (json['testing_csv_accuracy'] as num?)?.toDouble(),
        deduplicatedCvAccuracy: (json['deduplicated_cv_accuracy'] as num?)?.toDouble(),
        macroF1: (json['macro_f1'] as num?)?.toDouble(),
        visionModelReady: json['vision_model_ready'] == true,
        visionClasses: (json['vision_classes'] as List<dynamic>? ?? [])
            .map((e) => e.toString())
            .toList(),
        visionSupportedFormats: (json['vision_supported_formats'] as List<dynamic>? ?? ['JPG', 'PNG', 'WebP'])
            .map((e) => e.toString())
            .toList(),
      );
}

// ─── Patient ──────────────────────────────────────────────────────────────────

class PatientModel extends Equatable {
  final String id;
  final String? doctorId;
  final String nom;
  final String? prenom;
  final int? age;
  final String? statut;
  final String? derniereConsultation;
  final String? type;
  final String? faculte;
  final String? niveau;
  final String? email;
  final String? telephone;
  final String? cin;
  final String? sexe;
  final String? dateNaissance;
  final String? adresse;
  final String? antecedentsMedicaux;
  final String? allergies;
  final String? medicamentsActuels;
  final String? diagnostic;

  const PatientModel({
    required this.id,
    this.doctorId,
    required this.nom,
    this.prenom,
    this.age,
    this.statut,
    this.derniereConsultation,
    this.type,
    this.faculte,
    this.niveau,
    this.email,
    this.telephone,
    this.cin,
    this.sexe,
    this.dateNaissance,
    this.adresse,
    this.antecedentsMedicaux,
    this.allergies,
    this.medicamentsActuels,
    this.diagnostic,
  });

  factory PatientModel.fromJson(Map<String, dynamic> json) => PatientModel(
        id: (json['id'] ?? '').toString(),
        doctorId: json['doctor_id']?.toString(),
        nom: (json['nom'] ?? '').toString(),
        prenom: json['prenom']?.toString(),
        age: json['age'] != null ? (json['age'] as num).toInt() : null,
        statut: json['statut']?.toString(),
        derniereConsultation: json['derniereConsultation']?.toString(),
        type: json['type']?.toString(),
        faculte: json['faculte']?.toString(),
        niveau: json['niveau']?.toString(),
        email: json['email']?.toString(),
        telephone: json['telephone']?.toString(),
        cin: json['cin']?.toString(),
        sexe: json['sexe']?.toString(),
        dateNaissance: json['dateNaissance']?.toString(),
        adresse: json['adresse']?.toString(),
        antecedentsMedicaux: json['antecedentsMedicaux']?.toString(),
        allergies: json['allergies']?.toString(),
        medicamentsActuels: json['medicamentsActuels']?.toString(),
        diagnostic: json['diagnostic']?.toString(),
      );

  Map<String, dynamic> toPayload() => {
        'nom': nom,
        'prenom': prenom ?? '',
        if (age != null) 'age': age,
        'type': type ?? 'etudiant',
        if (faculte != null && faculte!.isNotEmpty) 'faculte': faculte,
        if (niveau != null && niveau!.isNotEmpty) 'niveau': niveau,
        'statut': statut ?? 'Actif',
        if (email != null) 'email': email,
        if (telephone != null) 'telephone': telephone,
        if (cin != null) 'cin': cin,
        if (sexe != null) 'sexe': sexe,
        if (dateNaissance != null && dateNaissance!.isNotEmpty) 'dateNaissance': dateNaissance,
        if (adresse != null) 'adresse': adresse,
        if (antecedentsMedicaux != null) 'antecedentsMedicaux': antecedentsMedicaux,
        if (allergies != null) 'allergies': allergies,
        if (medicamentsActuels != null) 'medicamentsActuels': medicamentsActuels,
      };

  String get fullName => prenom != null && prenom!.isNotEmpty
      ? '$prenom $nom'.trim()
      : nom;

  @override
  List<Object?> get props => [id, nom, prenom, statut, type, email, telephone];
}

// ─── Consultation History ─────────────────────────────────────────────────────

class ConsultationRecord extends Equatable {
  final String id;
  final String? doctorId;
  final String? patientId;
  final String patientName;
  final String predictedDisease;
  final double confidence;
  final String modelVersion;
  final String notes;
  final DateTime date;
  final List<String> symptoms;
  final List<PredictionResult> predictions;

  const ConsultationRecord({
    required this.id,
    this.doctorId,
    this.patientId,
    required this.patientName,
    required this.predictedDisease,
    required this.confidence,
    this.modelVersion = 'RF-v2.0',
    this.notes = '',
    required this.date,
    required this.symptoms,
    this.predictions = const [],
  });

  factory ConsultationRecord.fromJson(Map<String, dynamic> json) {
    return ConsultationRecord(
      id: (json['id'] ?? '').toString(),
      doctorId: json['doctor_id']?.toString(),
      patientId: json['patient_id']?.toString(),
      patientName: (json['patient_name'] ?? '').toString(),
      predictedDisease: (json['predicted_disease'] ?? '').toString(),
      confidence: (json['confidence'] ?? 0.0).toDouble(),
      modelVersion: (json['model_version'] ?? 'RF-v2.0').toString(),
      notes: (json['notes'] ?? '').toString(),
      date: json['date'] != null && json['date'].toString().isNotEmpty
          ? (DateTime.tryParse(json['date'].toString()) ?? DateTime.now())
          : DateTime.now(),
      symptoms: (json['symptoms'] as List<dynamic>?)?.map((e) => e.toString()).toList() ?? const [],
      predictions: (json['predictions'] as List<dynamic>?)
              ?.whereType<Map<String, dynamic>>()
              .map(PredictionResult.fromJson)
              .toList() ??
          const [],
    );
  }

  @override
  List<Object?> get props => [id, patientId, patientName, predictedDisease, confidence, notes];
}

// ─── Clinical Dynamic Entities (Examens, Ordonnances, Rendez-vous) ───────────

class ExamenModel extends Equatable {
  final String id;
  final String patient;
  final String patientId;
  final String type;
  final String categorie;
  final String date;
  final String medecin;
  final String diagnostic;
  final String orientation;
  final String urgence;
  final String statut;

  const ExamenModel({
    required this.id,
    required this.patient,
    this.patientId = '',
    required this.type,
    required this.categorie,
    required this.date,
    required this.medecin,
    required this.diagnostic,
    required this.orientation,
    this.urgence = 'Normal',
    this.statut = 'En attente',
  });

  factory ExamenModel.fromJson(Map<String, dynamic> json) => ExamenModel(
        id: (json['id'] ?? '').toString(),
        patient: (json['patient'] ?? '').toString(),
        patientId: (json['patientId'] ?? '').toString(),
        type: (json['type'] ?? '').toString(),
        categorie: (json['categorie'] ?? '').toString(),
        date: (json['date'] ?? '').toString(),
        medecin: (json['medecin'] ?? '').toString(),
        diagnostic: (json['diagnostic'] ?? '').toString(),
        orientation: (json['orientation'] ?? '').toString(),
        urgence: (json['urgence'] ?? 'Normal').toString(),
        statut: (json['statut'] ?? 'En attente').toString(),
      );

  Map<String, dynamic> toPayload() => {
        'patient': patient,
        'patientId': patientId,
        'type': type,
        'categorie': categorie,
        'date': date,
        'medecin': medecin,
        'diagnostic': diagnostic,
        'orientation': orientation,
        'urgence': urgence,
        'statut': statut,
      };

  @override
  List<Object?> get props => [id, patient, categorie, date, statut, urgence];
}

class MedicamentItem extends Equatable {
  final String nom;
  final String posologie;
  final String duree;

  const MedicamentItem({required this.nom, this.posologie = '', this.duree = ''});

  factory MedicamentItem.fromJson(Map<String, dynamic> json) => MedicamentItem(
        nom: (json['nom'] ?? '').toString(),
        posologie: (json['posologie'] ?? '').toString(),
        duree: (json['duree'] ?? '').toString(),
      );

  Map<String, dynamic> toJson() => {'nom': nom, 'posologie': posologie, 'duree': duree};

  @override
  List<Object?> get props => [nom, posologie, duree];
}

class OrdonnanceModel extends Equatable {
  final String id;
  final String patient;
  final String patientId;
  final String medecin;
  final String date;
  final String duree;
  final String statut;
  final String diagnostic;
  final String instructions;
  final List<MedicamentItem> medicaments;

  const OrdonnanceModel({
    required this.id,
    required this.patient,
    this.patientId = '',
    required this.medecin,
    required this.date,
    this.duree = '',
    this.statut = 'Active',
    required this.diagnostic,
    this.instructions = '',
    this.medicaments = const [],
  });

  factory OrdonnanceModel.fromJson(Map<String, dynamic> json) => OrdonnanceModel(
        id: (json['id'] ?? '').toString(),
        patient: (json['patient'] ?? '').toString(),
        patientId: (json['patientId'] ?? '').toString(),
        medecin: (json['medecin'] ?? '').toString(),
        date: (json['date'] ?? '').toString(),
        duree: (json['duree'] ?? '').toString(),
        statut: (json['statut'] ?? 'Active').toString(),
        diagnostic: (json['diagnostic'] ?? '').toString(),
        instructions: (json['instructions'] ?? '').toString(),
        medicaments: (json['medicaments'] as List<dynamic>? ?? [])
            .whereType<Map<String, dynamic>>()
            .map(MedicamentItem.fromJson)
            .toList(),
      );

  Map<String, dynamic> toPayload() => {
        'patient': patient,
        'patientId': patientId,
        'medecin': medecin,
        'date': date,
        'duree': duree,
        'statut': statut,
        'diagnostic': diagnostic,
        'instructions': instructions,
        'medicaments': medicaments.map((m) => m.toJson()).toList(),
      };

  @override
  List<Object?> get props => [id, patient, date, statut, medicaments];
}

class RendezVousModel extends Equatable {
  final String id;
  final String patient;
  final String patientId;
  final String type;
  final String date;
  final String heure;
  final String duree;
  final String medecin;
  final String cabinet;
  final String motif;
  final String telephone;
  final String email;
  final String notes;
  final String statut;

  const RendezVousModel({
    required this.id,
    required this.patient,
    this.patientId = '',
    required this.type,
    required this.date,
    required this.heure,
    this.duree = '30 min',
    required this.medecin,
    this.cabinet = '',
    required this.motif,
    this.telephone = '',
    this.email = '',
    this.notes = '',
    this.statut = 'Programmé',
  });

  factory RendezVousModel.fromJson(Map<String, dynamic> json) => RendezVousModel(
        id: (json['id'] ?? '').toString(),
        patient: (json['patient'] ?? '').toString(),
        patientId: (json['patientId'] ?? '').toString(),
        type: (json['type'] ?? '').toString(),
        date: (json['date'] ?? '').toString(),
        heure: (json['heure'] ?? '').toString(),
        duree: (json['duree'] ?? '30 min').toString(),
        medecin: (json['medecin'] ?? '').toString(),
        cabinet: (json['cabinet'] ?? '').toString(),
        motif: (json['motif'] ?? '').toString(),
        telephone: (json['telephone'] ?? '').toString(),
        email: (json['email'] ?? '').toString(),
        notes: (json['notes'] ?? '').toString(),
        statut: (json['statut'] ?? 'Programmé').toString(),
      );

  Map<String, dynamic> toPayload() => {
        'patient': patient,
        'patientId': patientId,
        'type': type,
        'date': date,
        'heure': heure,
        'duree': duree,
        'medecin': medecin,
        'cabinet': cabinet,
        'motif': motif,
        'telephone': telephone,
        'email': email,
        'notes': notes,
        'statut': statut,
      };

  @override
  List<Object?> get props => [id, patient, date, heure, statut];
}

class StatsModel {
  final int patients;
  final int activePatients;
  final int consultations;
  final int examens;
  final int ordonnances;
  final int rendezvous;
  final double ponctualite;
  final double tauxMaintienRdv;
  final double suivi;
  final double avgConfidence;
  final List<Map<String, dynamic>> topDiseases;
  final List<Map<String, dynamic>> monthlyChart;
  final List<Map<String, dynamic>> patientTypes;
  final List<Map<String, dynamic>> alerts;

  const StatsModel({
    this.patients = 0,
    this.activePatients = 0,
    this.consultations = 0,
    this.examens = 0,
    this.ordonnances = 0,
    this.rendezvous = 0,
    this.ponctualite = 100,
    this.tauxMaintienRdv = 100,
    this.suivi = 0,
    this.avgConfidence = 0,
    this.topDiseases = const [],
    this.monthlyChart = const [],
    this.patientTypes = const [],
    this.alerts = const [],
  });

  factory StatsModel.fromJson(Map<String, dynamic> json) {
    final totals = (json['totals'] as Map<String, dynamic>?) ?? {};
    final overview = (json['overview'] as Map<String, dynamic>?) ?? {};
    return StatsModel(
      patients: (totals['patients'] ?? 0) as int,
      activePatients: (totals['active_patients'] ?? 0) as int,
      consultations: (totals['consultations'] ?? 0) as int,
      examens: (totals['examens'] ?? 0) as int,
      ordonnances: (totals['ordonnances'] ?? 0) as int,
      rendezvous: (totals['rendezvous'] ?? 0) as int,
      ponctualite: ((overview['ponctualite'] ?? 100) as num).toDouble(),
      tauxMaintienRdv: ((overview['taux_maintien_rdv'] ?? 100) as num).toDouble(),
      suivi: ((overview['suivi'] ?? 0) as num).toDouble(),
      avgConfidence: ((overview['avg_confidence'] ?? 0) as num).toDouble(),
      topDiseases: (json['top_diseases'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .toList(),
      monthlyChart: (json['monthly_chart'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .toList(),
      patientTypes: (json['patient_types'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .toList(),
      alerts: (json['alerts'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .toList(),
    );
  }
}
