"""
SinaDiag – ML Training Script
Trains a Random Forest classifier on the Kaggle disease-symptom dataset.
Outputs:
  - data/model.pkl    : trained RandomForestClassifier
  - data/symptoms.pkl : ordered list of symptom column names (raw, from CSV)
  - data/classes.pkl  : ordered list of disease class names
"""

import os
import pickle
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score

# ── Paths ──────────────────────────────────────────────────────────────────
BASE_DIR    = os.path.dirname(__file__)
DATA_DIR    = os.path.join(BASE_DIR, "data")
TRAIN_CSV   = os.path.join(DATA_DIR, "Training.csv")
MODEL_PATH  = os.path.join(DATA_DIR, "model.pkl")
SYMPTOMS_PATH = os.path.join(DATA_DIR, "symptoms.pkl")
CLASSES_PATH  = os.path.join(DATA_DIR, "classes.pkl")

# ── Load Data ──────────────────────────────────────────────────────────────
print("📂  Loading dataset …")
df = pd.read_csv(TRAIN_CSV)

# Drop unnamed / empty trailing columns that sometimes appear in Kaggle CSVs
df = df.loc[:, ~df.columns.str.startswith("Unnamed")]
df.columns = df.columns.str.strip()   # strip whitespace from column names

# Separate features and target
TARGET_COL = "prognosis"
symptom_cols = [c for c in df.columns if c != TARGET_COL]

X = df[symptom_cols].values
y = df[TARGET_COL].values

print(f"   Symptoms : {len(symptom_cols)}")
print(f"   Samples  : {len(X)}")
print(f"   Diseases : {len(set(y))}")

# ── Train / Test Split ─────────────────────────────────────────────────────
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)

# ── Model ──────────────────────────────────────────────────────────────────
print("\n🌲  Training RandomForestClassifier …")
clf = RandomForestClassifier(
    n_estimators=200,
    max_depth=None,
    min_samples_split=2,
    random_state=42,
    n_jobs=-1,
)
clf.fit(X_train, y_train)

# ── Evaluate ───────────────────────────────────────────────────────────────
y_pred = clf.predict(X_test)
acc = accuracy_score(y_test, y_pred)
print(f"✅  Test accuracy : {acc * 100:.2f} %")

# ── Save Artifacts ─────────────────────────────────────────────────────────
with open(MODEL_PATH, "wb") as f:
    pickle.dump(clf, f)
with open(SYMPTOMS_PATH, "wb") as f:
    pickle.dump(symptom_cols, f)
with open(CLASSES_PATH, "wb") as f:
    pickle.dump(list(clf.classes_), f)

print(f"\n💾  Saved model   → {MODEL_PATH}")
print(f"💾  Saved symptoms → {SYMPTOMS_PATH}")
print(f"💾  Saved classes  → {CLASSES_PATH}")
print("\n🚀  Training complete! Run the FastAPI server with: uvicorn main:app --reload")
