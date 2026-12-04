"""
SinaDiag End-to-End Cross-Notebook Integration, Schema Consistency & Regression Suite
Covers Tasks 1-7:
  - Canonical 132-feature schema SHA-256 parity across Training.csv, Backend, NB1, NB3, and NB4
  - Legacy double-underscore bug elimination (spotting__urination -> spotting_ urination, etc.)
  - Drop-in schema validation compatibility across NB1, NB3, Backend
  - NB1 LightGBM small-dataset optimization & Testing.csv leakage honesty
  - NB3 Case 5 regression + space-feature inference
  - NB4 external NB3 integration, 0.80 semantic threshold, and clean Cell #43 output
"""

import hashlib
import json
import pickle
from pathlib import Path

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[2]
NB_DIR = REPO_ROOT / "notebooks"
BACKEND_DATA = REPO_ROOT / "backend" / "data"
SHARED_SCHEMA_PATH = NB_DIR / "shared_feature_schema.json"
CONTRACT_PATH = NB_DIR / "integration_contract.json"

NB1_DIR = NB_DIR / "sinadiag_model_v3"
NB3_DIR = NB_DIR / "sinadiag_production"
NB4_DIR = NB_DIR / "sinadiag_nlp_final"

EXPECTED_SPACE_COLS = ("spotting_ urination", "foul_smell_of urine", "dischromic _patches")
FORBIDDEN_RENAMED_COLS = ("spotting__urination", "foul_smell_of_urine", "dischromic__patches")


def test_shared_schema_and_all_artifacts_match_exact_sha256():
    schema = json.loads(SHARED_SCHEMA_PATH.read_text(encoding="utf-8"))
    backend_schema = json.loads((BACKEND_DATA / "feature_schema.json").read_text(encoding="utf-8"))
    nb1_schema = json.loads((NB1_DIR / "feature_schema.json").read_text(encoding="utf-8"))
    nb3_schema = json.loads((NB3_DIR / "feature_schema.json").read_text(encoding="utf-8"))
    nb4_schema = json.loads((NB4_DIR / "feature_schema.json").read_text(encoding="utf-8"))

    canonical_cols = schema["feature_columns_in_model_order"]
    expected_sha = hashlib.sha256(json.dumps(canonical_cols).encode("utf-8")).hexdigest()

    assert len(canonical_cols) == len(set(canonical_cols)) == 132
    assert schema["feature_schema_sha256"] == expected_sha
    for col in EXPECTED_SPACE_COLS:
        assert col in canonical_cols
    for bad in FORBIDDEN_RENAMED_COLS:
        assert bad not in canonical_cols
    assert "fluid_overload" in canonical_cols and "fluid_overload.1" in canonical_cols

    for sub_name, sub_schema in (
        ("backend", backend_schema),
        ("nb1", nb1_schema),
        ("nb3", nb3_schema),
        ("nb4", nb4_schema),
    ):
        assert sub_schema["feature_columns_in_model_order"] == canonical_cols, f"{sub_name} feature order differs"
        assert sub_schema["feature_schema_sha256"] == expected_sha, f"{sub_name} sha256 differs"

    for sym_pkl in (
        BACKEND_DATA / "symptoms.pkl",
        NB1_DIR / "symptoms.pkl",
        NB3_DIR / "symptoms.pkl",
    ):
        with open(sym_pkl, "rb") as f:
            loaded = pickle.load(f)
        assert loaded == canonical_cols, f"Feature list mismatch in {sym_pkl}"


def test_nb1_nb3_backend_model_interoperability():
    schema = json.loads(SHARED_SCHEMA_PATH.read_text(encoding="utf-8"))
    canonical_cols = schema["feature_columns_in_model_order"]
    canonical_classes = set(schema["class_labels_canonical"])

    vec = np.zeros((1, 132), dtype=int)
    for col in ("itching", "skin_rash", "nodal_skin_eruptions"):
        vec[0, canonical_cols.index(col)] = 1

    for name, dir_path in (("backend", BACKEND_DATA), ("nb1", NB1_DIR), ("nb3", NB3_DIR)):
        with open(dir_path / "model.pkl", "rb") as f:
            m = pickle.load(f)
        with open(dir_path / "classes.pkl", "rb") as f:
            cls_obj = pickle.load(f)
        cls_names = [str(c) for c in (cls_obj.classes_ if hasattr(cls_obj, "classes_") else cls_obj)]
        assert set(cls_names) == canonical_classes, f"{name} classes differ"
        assert m.n_features_in_ == 132
        proba = m.predict_proba(vec)[0]
        top_idx = int(np.argmax(proba))
        raw_top = m.classes_[top_idx]
        top_label = cls_names[int(raw_top)] if isinstance(raw_top, (int, np.integer)) else str(raw_top)
        assert top_label == "Fungal infection", f"{name} unexpected prediction: {top_label}"


def test_nb1_lightgbm_optimization_and_leakage_metadata():
    m1 = json.loads((NB1_DIR / "metrics.json").read_text(encoding="utf-8"))
    m3 = json.loads((NB3_DIR / "metrics.json").read_text(encoding="utf-8"))
    mb = json.loads((BACKEND_DATA / "metrics.json").read_text(encoding="utf-8"))

    assert m1["n_symptoms"] == 132 and m1["n_classes"] == 41 and m1["n_training_patterns"] == 304
    assert m1["lightgbm_cv_accuracy_mean"] >= 0.90
    assert m1["testing_csv_rows_identical_to_training"] == 41
    assert m1["clinical_validation_status"] == "not_clinically_validated"

    assert m3["n_symptoms"] == 132 and m3["n_classes"] == 41 and m3["n_training_patterns"] == 304
    assert m3["testing_csv_rows_identical_to_training"] == 41
    assert m3["clinical_validation_status"] == "not_clinically_validated"

    assert mb["testing_csv_rows_identical_to_training"] == 41
    assert mb["unique_patterns"] == 304


def test_nb3_case5_and_calibrated_model_regression():
    with open(NB3_DIR / "model_xgb.pkl", "rb") as f:
        xgb_cal = pickle.load(f)
    with open(NB3_DIR / "symptoms.pkl", "rb") as f:
        cols = pickle.load(f)
    with open(NB3_DIR / "classes.pkl", "rb") as f:
        le = pickle.load(f)

    case5_cols = [
        "headache",
        "dizziness",
        "vomiting",
        "irregular_sugar_level",
        "excessive_hunger",
        "polyuria",
        "fatigue",
    ]
    vec = np.zeros(len(cols), dtype=int)
    for c in case5_cols:
        vec[cols.index(c)] = 1
    assert int(vec.sum()) == 7

    probs = xgb_cal.predict_proba(vec.reshape(1, -1))[0]
    top2 = [str(le.classes_[i]) for i in np.argsort(probs)[::-1][:2]]
    assert top2 == ["Paralysis (brain hemorrhage)", "Diabetes"]

    uti_vec = np.zeros(len(cols), dtype=int)
    for c in ("burning_micturition", "spotting_ urination", "foul_smell_of urine", "continuous_feel_of_urine"):
        uti_vec[cols.index(c)] = 1
    uti_probs = xgb_cal.predict_proba(uti_vec.reshape(1, -1))[0]
    assert str(le.classes_[int(np.argmax(uti_probs))]) == "Urinary tract infection"


def test_nb4_integration_threshold_and_clean_outputs():
    meta = json.loads((NB4_DIR / "model_and_run_metadata.json").read_text(encoding="utf-8"))
    nlp_cfg = json.loads((NB4_DIR / "nlp_config.json").read_text(encoding="utf-8"))
    contract = json.loads((NB4_DIR / "nb3_integration_contract.json").read_text(encoding="utf-8"))
    pipe_res = json.loads((NB4_DIR / "pipeline_test_results.json").read_text(encoding="utf-8"))
    schema = json.loads(SHARED_SCHEMA_PATH.read_text(encoding="utf-8"))

    assert meta["ml_model"]["is_external"] is True
    assert "sinadiag_production/model.pkl" in meta["ml_model"]["source"]
    assert contract["model_in_use"]["is_external_nb1_nb3"] is True
    assert contract["nb4_assumes"]["feature_schema"]["sha256"] == schema["feature_schema_sha256"]
    assert contract["status"].startswith("VERIFIED")

    assert nlp_cfg["cfg"]["semantic_threshold"] == 0.80
    assert nlp_cfg["semantic"]["threshold"] == 0.80
    assert meta["selected"]["semantic"]["threshold"] == 0.80
    for case_name, res in pipe_res.items():
        assert res["semantic"]["threshold"] == 0.80
        sug_syms = {s["symptom"] for s in res["semantic"]["suggestions"]}
        ml_cols = set(res["ml"]["input_columns"])
        assert not (sug_syms & ml_cols), f"Unconfirmed suggestion leaked into ML input in {case_name}"

    nb4_json = json.loads((NB_DIR / "sinadiag_04_llm_nlp.ipynb").read_text(encoding="utf-8"))
    c43_outs = nb4_json["cells"][43].get("outputs", [])
    assert not any(
        o.get("output_type") == "execute_result" and "None" in "".join(o.get("data", {}).get("text/plain", []))
        for o in c43_outs
    )

    top_contract = json.loads(CONTRACT_PATH.read_text(encoding="utf-8"))
    assert top_contract["feature_schema"]["feature_schema_sha256"] == schema["feature_schema_sha256"]
