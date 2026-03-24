import json
import os
import uuid
import pickle
import numpy as np
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(
    title="SinaDiag AI & Medical API",
    description="Backend complet pour SinaDiag – Random Forest ML + CRUD patients + Auth.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── ML Model Loading ─────────────────────────────────────────────────────────

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)

MODEL_PATH    = os.path.join(DATA_DIR, "model.pkl")
SYMPTOMS_PATH = os.path.join(DATA_DIR, "symptoms.pkl")
CLASSES_PATH  = os.path.join(DATA_DIR, "classes.pkl")

# Load ML artifacts at startup (None if model hasn't been trained yet)
ml_model:     Any = None
symptom_cols: List[str] = []
disease_classes: List[str] = []

def _load_ml():
    global ml_model, symptom_cols, disease_classes
    if os.path.exists(MODEL_PATH) and os.path.exists(SYMPTOMS_PATH):
        with open(MODEL_PATH,    "rb") as f: ml_model    = pickle.load(f)
        with open(SYMPTOMS_PATH, "rb") as f: symptom_cols = pickle.load(f)
        if os.path.exists(CLASSES_PATH):
            with open(CLASSES_PATH, "rb") as f: disease_classes = pickle.load(f)
        print(f"✅ ML model loaded – {len(symptom_cols)} symptoms, {len(disease_classes)} diseases")
    else:
        print("⚠️  ML model not found. Run train.py first.")

_load_ml()


# ─── File Persistence Setup ───────────────────────────────────────────────────
PATIENTS_FILE = os.path.join(DATA_DIR, "patients.json")
USERS_FILE    = os.path.join(DATA_DIR, "users.json")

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

def load_users() -> List[Dict[str, Any]]:
    if not os.path.exists(USERS_FILE):
        return []
    with open(USERS_FILE, "r", encoding="utf-8") as f:
        return json.load(f)

def save_users(users: List[Dict[str, Any]]):
    with open(USERS_FILE, "w", encoding="utf-8") as f:
        json.dump(users, f, ensure_ascii=False, indent=2)


# ─── Patients CRUD ────────────────────────────────────────────────────────────

@app.get("/api/patients")
async def get_patients():
    return load_patients()

@app.get("/api/patients/{patient_id}")
async def get_patient(patient_id: str):
    for p in load_patients():
        if p["id"] == patient_id:
            return p
    raise HTTPException(status_code=404, detail="Patient non trouvé")

@app.post("/api/patients")
async def create_patient(patient: dict):
    patients = load_patients()
    if not patient.get("id"):
        patient["id"] = f"P{len(patients) + 1:03d}"
    patients.append(patient)
    save_patients(patients)
    return patient

@app.put("/api/patients/{patient_id}")
async def update_patient(patient_id: str, updated_data: dict):
    patients = load_patients()
    for idx, p in enumerate(patients):
        if p["id"] == patient_id:
            patients[idx].update(updated_data)
            save_patients(patients)
            return patients[idx]
    raise HTTPException(status_code=404, detail="Patient non trouvé")

@app.delete("/api/patients/{patient_id}")
async def delete_patient(patient_id: str):
    patients = load_patients()
    filtered = [p for p in patients if p["id"] != patient_id]
    if len(filtered) == len(patients):
        raise HTTPException(status_code=404, detail="Patient non trouvé")
    save_patients(filtered)
    return {"message": "Patient supprimé avec succès"}


# ─── Auth ─────────────────────────────────────────────────────────────────────

class UserRegistration(BaseModel):
    firstName: str = ""
    lastName:  str = ""
    full_name: str = ""
    email:    str
    password: str
    role:     str = ""

class UserLogin(BaseModel):
    email:    str
    password: str

@app.post("/api/auth/register")
async def register_user(user_data: UserRegistration):
    users = load_users()
    for u in users:
        if u["email"].lower() == user_data.email.lower():
            raise HTTPException(status_code=400, detail="Un utilisateur avec cet email existe déjà.")
    full = user_data.full_name or f"{user_data.firstName} {user_data.lastName}".strip()
    new_user = {
        "id":        f"U{len(users) + 1:03d}",
        "full_name": full,
        "firstName": user_data.firstName,
        "lastName":  user_data.lastName,
        "email":     user_data.email,
        "role":      user_data.role,
        "password":  user_data.password,
    }
    users.append(new_user)
    save_users(users)
    safe = new_user.copy(); del safe["password"]
    return {"message": "Utilisateur créé avec succès", "user": safe}

@app.post("/api/auth/login")
async def login_user(login_data: UserLogin):
    for u in load_users():
        if u["email"].lower() == login_data.email.lower() and u["password"] == login_data.password:
            safe = u.copy(); del safe["password"]
            return {"token": f"mock-jwt-{u['id']}", "user": safe}
    raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect.")


# ─── ML Symptom & Predict Endpoints ──────────────────────────────────────────

def _format_symptom(raw: str) -> str:
    """Convert snake_case symptom names to a human-readable label."""
    return raw.replace("_", " ").strip().capitalize()


@app.get("/api/symptoms")
async def get_symptoms():
    """
    Returns the full list of symptoms extracted from the training dataset.
    Each item has:
      - key   : raw column name used for the ML model (e.g. 'high_fever')
      - label : formatted human-readable name (e.g. 'High fever')
    """
    if not symptom_cols:
        raise HTTPException(
            status_code=503,
            detail="Modèle ML non disponible. Exécutez train.py pour générer le modèle."
        )
    return [{"key": s, "label": _format_symptom(s)} for s in symptom_cols]


class PredictRequest(BaseModel):
    symptoms: List[str]   # list of raw symptom keys that the patient HAS


@app.post("/api/predict")
async def predict_disease(req: PredictRequest):
    """
    Accepts a list of active symptom keys and returns the top-3 predicted
    diseases with their confidence scores.
    """
    if ml_model is None:
        raise HTTPException(
            status_code=503,
            detail="Modèle ML non chargé. Exécutez train.py d'abord."
        )

    # Build a binary feature vector matching the training columns
    input_vec = np.zeros(len(symptom_cols), dtype=int)
    active_set = set(req.symptoms)
    for i, col in enumerate(symptom_cols):
        if col in active_set:
            input_vec[i] = 1

    # Get class probabilities
    proba = ml_model.predict_proba([input_vec])[0]
    classes = ml_model.classes_

    # Sort descending, take top 5
    top_indices = np.argsort(proba)[::-1][:5]

    results = []
    for rank, idx in enumerate(top_indices):
        conf = float(proba[idx])
        if conf < 0.005:       # skip negligible probabilities
            break
        results.append({
            "disease":    str(classes[idx]),
            "confidence": round(conf * 100, 1),
            "rank":       rank + 1,
        })

    if not results:
        results = [{"disease": "Indéterminé", "confidence": 0.0, "rank": 1}]

    return {
        "predictions":    results,
        "model_version":  "RF-v2.0",
        "active_symptoms": len(req.symptoms),
        "disclaimer":     "Outil d'aide à la décision. Le diagnostic final reste sous la responsabilité du médecin.",
    }


# ─── Keep the old mock endpoint for backwards compatibility ───────────────────

class OldSymptomsInput(BaseModel):
    fever: bool = False; chills: bool = False; fatigue: bool = False
    weight_loss: bool = False; night_sweats: bool = False
    abdominal_pain: bool = False; nausea: bool = False; diarrhea: bool = False
    constipation: bool = False; bloating: bool = False; gi_bleeding: bool = False
    dry_cough: bool = False; productive_cough: bool = False; dyspnea: bool = False
    chest_pain: bool = False; wheezing: bool = False; hemoptysis: bool = False
    palpitations: bool = False; angina: bool = False; edema: bool = False
    syncope: bool = False; hypertension: bool = False; headache: bool = False
    dizziness: bool = False; vision_problems: bool = False
    paresthesia: bool = False; confusion: bool = False

@app.post("/api/predict-diagnosis")
async def predict_diagnosis_legacy(symptoms: OldSymptomsInput):
    """Legacy endpoint – redirected to new ML engine when model is available."""
    active = [k for k, v in symptoms.model_dump().items() if v]
    result = await predict_disease(PredictRequest(symptoms=active))
    # Re-map to old response shape
    preds = [
        {"disease": p["disease"], "confidence": int(p["confidence"]), "icd10": "N/A"}
        for p in result["predictions"][:3]
    ]
    return {
        "predictions":     preds,
        "model_version":   result["model_version"],
        "disclaimer":      result["disclaimer"],
    }


# ─── Health Check ─────────────────────────────────────────────────────────────

@app.get("/")
def home():
    return {
        "status":        "ok",
        "message":       "SinaDiag AI Backend v2.0",
        "ml_ready":      ml_model is not None,
        "symptom_count": len(symptom_cols),
    }
