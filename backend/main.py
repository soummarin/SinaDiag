import json
import os
import uuid
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np

app = FastAPI(
    title="SinaDiag AI & Medical API",
    description="Backend robuste pour l'application Web et la future application Flutter.",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── File Persistence Setup ───────────────────────────────────────────────
DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)
PATIENTS_FILE = os.path.join(DATA_DIR, "patients.json")

INITIAL_PATIENTS = [
    {
      "id": "P001",
      "nom": "Sarah Martin",
      "prenom": "Sarah",
      "age": 22,
      "type": "etudiant",
      "faculte": "medecine",
      "niveau": "quatrieme-annee",
      "derniereConsultation": "2024-06-05",
      "statut": "Actif",
      "email": "sarah.martin@univ.ma",
      "telephone": "0612345678",
      "cin": "AB123456",
      "sexe": "feminin",
      "dateNaissance": "2002-03-15",
      "adresse": "123 Rue des Etudiants, Rabat",
      "antecedentsMedicaux": "Aucun antecedent particulier",
      "allergies": "Allergie aux arachides",
      "medicamentsActuels": "Vitamines D3",
      "contactUrgence": "Fatima Martin - 0654321987",
      "assuranceMedicale": "CNSS-ETU-2024"
    },
    {
      "id": "P002", 
      "nom": "Ahmed Ben Ali",
      "prenom": "Ahmed",
      "age": 45,
      "type": "enseignant",
      "departement": "Cardiologie",
      "grade": "professeur",
      "derniereConsultation": "2024-06-03",
      "statut": "Actif",
      "email": "ahmed.benali@univ.ma",
      "telephone": "0687654321",
      "cin": "CD789012",
      "sexe": "masculin",
      "dateNaissance": "1979-07-22",
      "adresse": "456 Avenue Mohammed V, Casablanca"
    }
]

def load_patients() -> List[Dict[str, Any]]:
    if not os.path.exists(PATIENTS_FILE):
        with open(PATIENTS_FILE, "w", encoding="utf-8") as f:
            json.dump(INITIAL_PATIENTS, f, ensure_ascii=False, indent=2)
        return INITIAL_PATIENTS
    with open(PATIENTS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)

def save_patients(patients: List[Dict[str, Any]]):
    with open(PATIENTS_FILE, "w", encoding="utf-8") as f:
        json.dump(patients, f, ensure_ascii=False, indent=2)

# ─── Patients CRUD Endpoints ──────────────────────────────────────────────────

@app.get("/api/patients")
async def get_patients():
    """Recuperer tous les patients"""
    return load_patients()

@app.get("/api/patients/{patient_id}")
async def get_patient(patient_id: str):
    patients = load_patients()
    for p in patients:
        if p["id"] == patient_id:
            return p
    raise HTTPException(status_code=404, detail="Patient non trouve")

@app.post("/api/patients")
async def create_patient(patient: dict):
    patients = load_patients()
    
    # Generate ID automatically if not provided or empty
    if not patient.get("id"):
        new_num = len(patients) + 1
        patient["id"] = f"P{new_num:03d}"
        
    patients.append(patient)
    save_patients(patients)
    return patient

@app.put("/api/patients/{patient_id}")
async def update_patient(patient_id: str, updated_data: dict):
    patients = load_patients()
    for idx, p in enumerate(patients):
        if p["id"] == patient_id:
            # Merge fields (keeping existing id)
            patients[idx].update(updated_data)
            save_patients(patients)
            return patients[idx]
    raise HTTPException(status_code=404, detail="Patient non trouve")

@app.delete("/api/patients/{patient_id}")
async def delete_patient(patient_id: str):
    patients = load_patients()
    filtered = [p for p in patients if p["id"] != patient_id]
    if len(filtered) == len(patients):
        raise HTTPException(status_code=404, detail="Patient non trouve")
    save_patients(filtered)
    return {"message": "Patient supprime avec succes"}


# ─── ML Prediction Models (Diagnosis AI) ──────────────────────────────────────

class SymptomsInput(BaseModel):
    fever: bool = False
    chills: bool = False
    fatigue: bool = False
    weight_loss: bool = False
    night_sweats: bool = False
    abdominal_pain: bool = False
    nausea: bool = False
    diarrhea: bool = False
    constipation: bool = False
    bloating: bool = False
    gi_bleeding: bool = False
    dry_cough: bool = False
    productive_cough: bool = False
    dyspnea: bool = False
    chest_pain: bool = False
    wheezing: bool = False
    hemoptysis: bool = False
    palpitations: bool = False
    angina: bool = False
    edema: bool = False
    syncope: bool = False
    hypertension: bool = False
    headache: bool = False
    dizziness: bool = False
    vision_problems: bool = False
    paresthesia: bool = False
    confusion: bool = False

class DiagnosisPrediction(BaseModel):
    disease: str
    confidence: int
    icd10: str

class PredictionResponse(BaseModel):
    predictions: List[DiagnosisPrediction]
    model_version: str
    disclaimer: str

DISEASE_PROFILES = {
    "Pneumonie bacterienne": {"icd10": "J18.9", "weights": {"fever": 0.9, "chills": 0.8, "productive_cough": 0.85, "dyspnea": 0.7, "chest_pain": 0.5, "fatigue": 0.6}},
    "Gastro-enterite aigue": {"icd10": "K52.9", "weights": {"nausea": 0.9, "diarrhea": 0.9, "abdominal_pain": 0.8, "fever": 0.5, "fatigue": 0.5}},
    "Syndrome grippal": {"icd10": "J11.1", "weights": {"fever": 0.95, "chills": 0.85, "fatigue": 0.9, "dry_cough": 0.75, "headache": 0.8}},
    "Asthme bronchique": {"icd10": "J45.9", "weights": {"wheezing": 0.95, "dyspnea": 0.9, "dry_cough": 0.7, "chest_pain": 0.4}},
    "Migraine": {"icd10": "G43.9", "weights": {"headache": 0.98, "nausea": 0.6, "vision_problems": 0.5, "dizziness": 0.4}}
}

def _mock_random_forest_predict(symptoms: dict) -> list[dict]:
    scores = {}
    for disease, profile in DISEASE_PROFILES.items():
        score = sum(weight for key, weight in profile["weights"].items() if symptoms.get(key, False))
        score += np.random.uniform(0, 0.15)
        scores[disease] = max(score, 0.0)
    
    total = sum(scores.values()) or 1.0
    probs = {d: s / total for d, s in scores.items()}
    ranked = sorted(probs.items(), key=lambda x: x[1], reverse=True)[:3]
    
    max_conf = ranked[0][1] if ranked else 1
    results = []
    for i, (disease, prob) in enumerate(ranked):
        cal = int((prob / max_conf) * np.random.randint(55, 86))
        cal = max(5, min(cal, 95))
        if i > 0 and cal >= results[i - 1]["confidence"]:
            cal = max(5, results[i - 1]["confidence"] - np.random.randint(8, 20))
        results.append({
            "disease": disease,
            "confidence": cal,
            "icd10": DISEASE_PROFILES[disease]["icd10"],
        })
    return results

@app.post("/api/predict-diagnosis", response_model=PredictionResponse)
async def predict_diagnosis(symptoms: SymptomsInput):
    preds = _mock_random_forest_predict(symptoms.model_dump())
    return PredictionResponse(
        predictions=[DiagnosisPrediction(**p) for p in preds],
        model_version="RF-mock-v1.1",
        disclaimer="Outil analytique. Le medecin reste seul juge du diagnostic."
    )

@app.get("/")
def home():
    return {"status": "ok", "message": "SinaDiag AI Backend"}
