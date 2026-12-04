export interface NotificationPreferences {
  email_alerts: boolean;
  result_notifications: boolean;
  appointment_reminders: boolean;
  product_updates: boolean;
}

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  full_name?: string;
  email: string;
  role: string;
  is_admin?: boolean;
  is_active?: boolean;
  avatar_url?: string | null;
  two_fa_enabled?: boolean;
  notification_preferences?: NotificationPreferences;
  created_at?: string;
  last_login_at?: string | null;
}

export interface Patient {
  id: string;
  doctor_id?: string | null;
  nom: string;
  prenom?: string;
  age?: number | null;
  type: string;
  faculte?: string | null;
  faculté?: string | null;
  niveau?: string | null;
  departement?: string | null;
  département?: string | null;
  grade?: string | null;
  service?: string | null;
  poste?: string | null;
  derniereConsultation: string;
  statut: string;
  email: string;
  telephone: string;
  cin?: string;
  sexe?: string;
  dateNaissance?: string | null;
  adresse?: string;
  antecedentsMedicaux?: string;
  allergies?: string;
  medicamentsActuels?: string;
  contactUrgence?: string;
  assuranceMedicale?: string;
  diagnostic?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PatientFilterCriteria {
  type?: string;
  faculte?: string;
  niveau?: string;
  statut?: string;
  sexe?: string;
  ageMin?: number;
  ageMax?: number;
  dateDebutConsultation?: Date;
  dateFinConsultation?: Date;
}

export interface Examen {
  id: string;
  doctor_id?: string;
  patient: string;
  patientId: string;
  type: string;
  categorie: string;
  date: string;
  medecin: string;
  statut: string;
  diagnostic: string;
  orientation: string;
  urgence: string;
  created_at?: string;
  updated_at?: string;
}

export interface Medicament {
  nom: string;
  posologie: string;
  duree: string;
}

export interface Ordonnance {
  id: string;
  doctor_id?: string;
  patient: string;
  patientId: string;
  medecin: string;
  date: string;
  statut: string;
  duree: string;
  medicaments: Medicament[];
  diagnostic: string;
  instructions: string;
  created_at?: string;
  updated_at?: string;
}

export interface RendezVous {
  id: string;
  doctor_id?: string;
  patient: string;
  patientId: string;
  type: string;
  date: string;
  heure: string;
  duree: string;
  medecin: string;
  cabinet: string;
  motif: string;
  telephone: string;
  email: string;
  notes?: string;
  statut: string;
  created_at?: string;
  updated_at?: string;
}

export interface SymptomItem {
  key: string;
  label: string;
  category?: string;
}

export interface PredictionResult {
  disease: string;
  confidence: number;
  rank: number;
}

export interface SymptomExplanation {
  symptom: string;
  label: string;
  delta_confidence: number;
  global_importance: number;
  impact: "favorable" | "neutre" | "atypique";
}

export interface RagClinicalContext {
  disease: string;
  score: number;
  specialty: string;
  summary: string;
  recommended_exams: string[];
  red_flags: string[];
}

export interface PredictResponse {
  predictions: PredictionResult[];
  model_version: string;
  active_symptoms: number;
  unknown_symptoms?: string[];
  explanations?: SymptomExplanation[];
  rag_context?: RagClinicalContext | null;
  disclaimer: string;
}

export interface AiStatusResponse {
  ollama_available: boolean;
  ollama_model: string;
  gemini_available: boolean;
  gemini_model?: string;
  spacy_available: boolean;
  rag_available?: boolean;
  xai_available?: boolean;
  rf_model_available?: boolean;
  active_provider: string;
  symptom_vocab_size?: number;
  feature_count?: number;
  kb_diseases?: number;
}

export interface ExtractSymptomsResponse {
  detected_symptoms: string[];
  symptom_count: number;
  semantic_matches?: Array<{ symptom: string; similarity: number }>;
  raw_text: string;
  method: string;
  note?: string;
}

export interface AiChatResponse {
  reply: string;
  provider: string;
  rag_references?: RagClinicalContext[];
  disclaimer: string;
}

export interface GenerateReportResponse {
  report: string;
  provider: string;
  top_diagnosis: string;
  symptom_count: number;
  rag_context?: RagClinicalContext | null;
  disclaimer: string;
}

export interface ConsultationRecord {
  id: string;
  doctor_id?: string;
  patient_id?: string | null;
  patient_name: string;
  symptoms: string[];
  predictions: PredictionResult[];
  predicted_disease: string;
  confidence: number;
  model_version: string;
  notes?: string;
  date: string;
}

export interface ModelInfo {
  ml_ready: boolean;
  model_version: string;
  symptom_count: number;
  disease_count: number;
  validation_accuracy?: number | null;
  testing_csv_accuracy?: number | null;
  deduplicated_cv_accuracy?: number | null;
  macro_f1?: number | null;
  macro_precision?: number | null;
  macro_recall?: number | null;
  unique_patterns?: number | null;
  trained_at?: string | null;
  vision_model_ready?: boolean;
  vision_architecture?: string | null;
  vision_classes?: string[];
  vision_supported_modalities?: string[];
  vision_supported_formats?: string[];
}

export interface VisionPredictionItem {
  disease: string;
  confidence: number;
  icd10?: string;
}

export interface VisionPredictResponse {
  predictions: VisionPredictionItem[];
  model_version: string;
  is_simulated: boolean;
  model_available: boolean;
  image_info: {
    filename?: string;
    format: string;
    size_bytes: number;
    symptoms_context?: string;
  };
  disclaimer: string;
}

export interface PatientDossier {
  patient: Patient;
  consultations: ConsultationRecord[];
  examens: Examen[];
  ordonnances: Ordonnance[];
  rendezvous: RendezVous[];
}

export interface StatsResponse {
  totals: {
    patients: number;
    active_patients: number;
    consultations: number;
    examens: number;
    ordonnances: number;
    rendezvous: number;
  };
  top_diseases: Array<{ maladie: string; cas: number; pourcentage: number }>;
  monthly_chart: Array<{
    mois: string;
    periode?: string;
    consultations: number;
    examens: number;
    ordonnances: number;
    rendezvous?: number;
  }>;
  patient_types: Array<{ name: string; value: number; color: string }>;
  recent_activity: Array<{
    action: string;
    patient: string;
    type: string;
    status: string;
    date: string;
    time: string;
  }>;
  alerts: Array<{
    title: string;
    desc: string;
    icon: string;
    type: string;
  }>;
  overview: {
    ponctualite: number;
    taux_maintien_rdv: number;
    suivi: number;
    avg_confidence: number;
  };
}

export interface SystemSettings {
  notifications: {
    emailNotifications: boolean;
    pushNotifications: boolean;
    smsNotifications: boolean;
    appointmentReminders: boolean;
    systemAlerts: boolean;
  };
  security: {
    twoFactorAuth: boolean;
    passwordExpiration: number;
    sessionTimeout: number;
    loginAttempts: number;
  };
  permissions: {
    allowPatientDeletion: boolean;
    allowStatsAccess: boolean;
    allowUserManagement: boolean;
    allowDataExport: boolean;
    allowSystemSettings: boolean;
  };
  database: {
    autoBackup: boolean;
    backupFrequency: string;
    retentionPeriod: number;
    lastBackup: string | null;
    maintenanceNotes: string;
  };
}
