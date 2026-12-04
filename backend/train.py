"""
SinaDiag – ML Training & Audit Script
Trains a Random Forest classifier on the disease-symptom dataset with full
data-quality, leakage, reproducibility, and per-class evaluation checks.

Outputs (under backend/data/):
  - model.pkl             : trained RandomForestClassifier (reproducible seed=42)
  - symptoms.pkl          : ordered list of 132 symptom column names
  - classes.pkl           : ordered list of disease class names
  - metrics.json          : summary metrics exposed via GET /api/model/info
  - evaluation_report.json: per-class precision/recall/F1 and confusion matrix summary
"""

import hashlib
import json
import os
import pickle
import re
from datetime import datetime, timezone

import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split

RANDOM_STATE = 42
BASE_DIR = os.path.dirname(__file__)
DATA_DIR = os.path.join(BASE_DIR, "data")
TRAIN_CSV = os.path.join(DATA_DIR, "Training.csv")
TEST_CSV = os.path.join(DATA_DIR, "Testing.csv")
MODEL_PATH = os.path.join(DATA_DIR, "model.pkl")
SYMPTOMS_PATH = os.path.join(DATA_DIR, "symptoms.pkl")
CLASSES_PATH = os.path.join(DATA_DIR, "classes.pkl")
SCHEMA_PATH = os.path.join(DATA_DIR, "feature_schema.json")
METRICS_PATH = os.path.join(DATA_DIR, "metrics.json")
EVAL_REPORT_PATH = os.path.join(DATA_DIR, "evaluation_report.json")


def _load_clean_csv(path: str) -> pd.DataFrame:
    df = pd.read_csv(path)
    df = df.loc[:, ~df.columns.str.startswith("Unnamed")]
    df.columns = df.columns.str.strip()
    if "prognosis" in df.columns:
        df["prognosis"] = df["prognosis"].astype(str).str.strip()
    return df


def _extract_confusions(y_true: np.ndarray, y_pred: np.ndarray, labels: list[str]) -> list[dict]:
    cm = confusion_matrix(y_true, y_pred, labels=labels)
    errors = []
    for i, actual in enumerate(labels):
        for j, predicted in enumerate(labels):
            if i != j and cm[i, j] > 0:
                errors.append({"actual": actual, "predicted": predicted, "count": int(cm[i, j])})
    return errors


def main() -> None:
    print("Loading dataset ...")
    df = _load_clean_csv(TRAIN_CSV)
    target_col = "prognosis"
    symptom_cols = [c for c in df.columns if c != target_col]

    missing_values = int(df.isna().sum().sum())
    if missing_values > 0:
        raise ValueError(f"Unexpected {missing_values} missing values in Training.csv")

    X_raw = df[symptom_cols].values
    y_raw = df[target_col].values

    class_counts = df[target_col].value_counts()
    df_unique = df.drop_duplicates().reset_index(drop=True)
    X_unique = df_unique[symptom_cols].values
    y_unique = df_unique[target_col].values
    unique_class_counts = df_unique[target_col].value_counts()

    print(f"   Symptoms         : {len(symptom_cols)}")
    print(f"   Raw Samples      : {len(X_raw)}")
    print(f"   Unique Patterns  : {len(X_unique)} (duplicates removed: {len(X_raw) - len(X_unique)})")
    print(f"   Diseases         : {len(class_counts)}")
    print(f"   Raw class count  : min={int(class_counts.min())}, max={int(class_counts.max())}")
    print(f"   Unique/class     : min={int(unique_class_counts.min())}, max={int(unique_class_counts.max())}")

    # 1. Raw hold-out split (audited explicitly for duplicate leakage)
    X_train, X_val, y_train, y_val = train_test_split(
        X_raw, y_raw, test_size=0.2, random_state=RANDOM_STATE, stratify=y_raw
    )
    raw_clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=None,
        min_samples_split=2,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )
    raw_clf.fit(X_train, y_train)
    val_acc = float(accuracy_score(y_val, raw_clf.predict(X_val)))
    print(f"\nRaw hold-out split accuracy : {val_acc * 100:.2f} %")
    if val_acc == 1.0 and len(X_unique) < len(X_raw):
        print(
            "   [AUDIT WARNING] Raw hold-out split accuracy is 100% due in part to "
            f"{len(X_raw) - len(X_unique)} repeated rows in Training.csv leaking identical patterns."
        )

    # 2. Leak-free 5-fold Stratified CV on deduplicated unique symptom patterns
    skf = StratifiedKFold(n_splits=5, shuffle=True, random_state=RANDOM_STATE)
    cv_clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=None,
        min_samples_split=2,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )
    y_cv_pred = cross_val_predict(cv_clf, X_unique, y_unique, cv=skf)
    dedup_cv_acc = float(accuracy_score(y_unique, y_cv_pred))
    macro_precision = float(precision_score(y_unique, y_cv_pred, average="macro", zero_division=0))
    macro_recall = float(recall_score(y_unique, y_cv_pred, average="macro", zero_division=0))
    macro_f1 = float(f1_score(y_unique, y_cv_pred, average="macro", zero_division=0))
    cv_per_class = classification_report(y_unique, y_cv_pred, output_dict=True, zero_division=0)
    cv_confusions = _extract_confusions(y_unique, y_cv_pred, sorted(df[target_col].unique()))

    print(f"Deduplicated 5-fold CV acc  : {dedup_cv_acc * 100:.2f} %")
    print(
        f"Deduplicated Macro P / R / F1: "
        f"{macro_precision * 100:.2f}% / {macro_recall * 100:.2f}% / {macro_f1 * 100:.2f}%"
    )

    # 3. Final model trained cleanly on deduplicated unique patterns with fixed seed
    #    Verify determinism / prediction consistency across identical fits.
    final_clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=None,
        min_samples_split=2,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    ).fit(X_unique, y_unique)
    repro_clf = RandomForestClassifier(
        n_estimators=200,
        max_depth=None,
        min_samples_split=2,
        random_state=RANDOM_STATE,
        n_jobs=-1,
    ).fit(X_unique, y_unique)
    deterministic = bool(np.allclose(final_clf.predict_proba(X_unique), repro_clf.predict_proba(X_unique)))
    print(f"Prediction determinism check: {deterministic}")

    # 4. External Testing.csv holdout evaluation (explicitly audited for Training.csv overlap)
    holdout_metrics = None
    holdout_confusions = []
    testing_overlap_rows = 0
    if os.path.exists(TEST_CSV):
        df_test = _load_clean_csv(TEST_CSV)
        if target_col in df_test.columns and all(c in df_test.columns for c in symptom_cols):
            train_row_set = set(map(tuple, df[symptom_cols + [target_col]].to_numpy()))
            testing_overlap_rows = int(
                sum(tuple(r) in train_row_set for r in df_test[symptom_cols + [target_col]].to_numpy())
            )
            X_holdout = df_test[symptom_cols].values
            y_holdout = df_test[target_col].values
            y_holdout_pred = final_clf.predict(X_holdout)
            holdout_acc = float(accuracy_score(y_holdout, y_holdout_pred))
            holdout_precision = float(precision_score(y_holdout, y_holdout_pred, average="macro", zero_division=0))
            holdout_recall = float(recall_score(y_holdout, y_holdout_pred, average="macro", zero_division=0))
            holdout_f1 = float(f1_score(y_holdout, y_holdout_pred, average="macro", zero_division=0))
            holdout_confusions = _extract_confusions(y_holdout, y_holdout_pred, list(final_clf.classes_))
            holdout_metrics = {
                "samples": int(len(df_test)),
                "rows_identical_to_training": testing_overlap_rows,
                "is_contaminated_for_generalization": testing_overlap_rows > 0,
                "accuracy": round(holdout_acc * 100, 2),
                "macro_precision": round(holdout_precision * 100, 2),
                "macro_recall": round(holdout_recall * 100, 2),
                "macro_f1": round(holdout_f1 * 100, 2),
                "off_diagonal_errors": holdout_confusions,
                "per_class": classification_report(y_holdout, y_holdout_pred, output_dict=True, zero_division=0),
            }
            print(
                f"Testing.csv accuracy ({len(df_test)} samples, {testing_overlap_rows}/{len(df_test)} identical to Training.csv): "
                f"{holdout_acc * 100:.2f} % (errors: {len(holdout_confusions)})"
            )

    # 5. Serialize artifacts, canonical shared schema & audit reports
    with open(MODEL_PATH, "wb") as f:
        pickle.dump(final_clf, f)
    with open(SYMPTOMS_PATH, "wb") as f:
        pickle.dump(symptom_cols, f)
    with open(CLASSES_PATH, "wb") as f:
        pickle.dump(list(final_clf.classes_), f)

    raw_df = pd.read_csv(TRAIN_CSV)
    raw_labels = sorted(raw_df["prognosis"].astype(str).unique())
    canonical_labels = list(final_clf.classes_)
    schema_sha256 = hashlib.sha256(json.dumps(symptom_cols).encode("utf-8")).hexdigest()

    def _col_slug(col: str) -> str:
        return re.sub(r"_+", "_", str(col).strip().lower().replace(" ", "_"))

    def _display_label(lab: str) -> str:
        return re.sub(r"\s+", " ", str(lab).strip())

    feature_schema = {
        "schema_version": "sinadiag-feature-schema-v1.0",
        "n_features": len(symptom_cols),
        "n_classes": len(canonical_labels),
        "feature_columns_in_model_order": symptom_cols,
        "feature_schema_sha256": schema_sha256,
        "class_labels_canonical": canonical_labels,
        "class_labels_verbatim": raw_labels,
        "class_label_verbatim_to_canonical": {v: v.strip() for v in raw_labels},
        "class_label_canonical_to_verbatim": {v.strip(): v for v in raw_labels},
        "class_label_display_map": {v: _display_label(v) for v in raw_labels},
        "slug_to_column": {_col_slug(c): c for c in symptom_cols},
        "space_containing_columns": [c for c in symptom_cols if " " in c],
    }
    with open(SCHEMA_PATH, "w", encoding="utf-8") as f:
        json.dump(feature_schema, f, indent=2, ensure_ascii=False)

    trained_at = datetime.now(timezone.utc).isoformat()
    metrics = {
        "model_version": "RF-v2.0",
        "symptom_count": len(symptom_cols),
        "disease_count": len(final_clf.classes_),
        "feature_schema_sha256": schema_sha256,
        "training_samples": int(len(X_raw)),
        "unique_patterns": int(len(X_unique)),
        "duplicate_rows_removed": int(len(X_raw) - len(X_unique)),
        "validation_accuracy": round(val_acc * 100, 2),
        "deduplicated_cv_accuracy": round(dedup_cv_acc * 100, 2),
        "macro_precision": round(macro_precision * 100, 2),
        "macro_recall": round(macro_recall * 100, 2),
        "macro_f1": round(macro_f1 * 100, 2),
        "testing_csv_accuracy": holdout_metrics["accuracy"] if holdout_metrics else None,
        "testing_csv_rows_identical_to_training": testing_overlap_rows,
        "deterministic": deterministic,
        "clinical_disclaimer": (
            "Synthetic-benchmark metrics measure separation on Training.csv/Testing.csv patterns only "
            "and do NOT constitute clinical diagnostic validation."
        ),
        "trained_at": trained_at,
    }
    with open(METRICS_PATH, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2, ensure_ascii=False)

    eval_report = {
        "summary": metrics,
        "dataset_audit": {
            "missing_values": missing_values,
            "raw_rows": int(len(X_raw)),
            "unique_patterns": int(len(X_unique)),
            "duplicate_rows": int(len(X_raw) - len(X_unique)),
            "raw_samples_per_class_min": int(class_counts.min()),
            "raw_samples_per_class_max": int(class_counts.max()),
            "unique_patterns_per_class_min": int(unique_class_counts.min()),
            "unique_patterns_per_class_max": int(unique_class_counts.max()),
            "testing_csv_overlap": {
                "total_rows": holdout_metrics["samples"] if holdout_metrics else 0,
                "rows_identical_to_training": testing_overlap_rows,
            },
        },
        "deduplicated_5fold_cv": {
            "off_diagonal_errors": cv_confusions,
            "per_class": cv_per_class,
        },
        "testing_csv": holdout_metrics,
    }
    with open(EVAL_REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(eval_report, f, indent=2, ensure_ascii=False)

    print(f"\nSaved model             -> {MODEL_PATH}")
    print(f"Saved symptoms          -> {SYMPTOMS_PATH}")
    print(f"Saved classes           -> {CLASSES_PATH}")
    print(f"Saved feature schema    -> {SCHEMA_PATH}")
    print(f"Saved metrics           -> {METRICS_PATH}")
    print(f"Saved evaluation report -> {EVAL_REPORT_PATH}")


if __name__ == "__main__":
    main()
