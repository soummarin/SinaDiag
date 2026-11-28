# SinaDiag Medical Vision CNN — Setup & Dataset Requirements

## Current Deployment Status

By default, **no trained computer-vision weights (`medical_vision_model_v1.pth`) are bundled** with SinaDiag, and `torch` / `torchvision` are optional runtime dependencies. Until real labeled medical imaging data is provided and trained:

- `GET /api/model/info` reports `"vision_model_ready": false`
- `POST /api/predict_image` validates uploaded image bytes (magic headers, max 10 MB, JPG/PNG/WebP) and returns `"model_available": false` with `"predictions": []` rather than generating fabricated clinical diagnoses
- `POST /api/dataset/upload` collects clinician-labeled images directly into `backend/data/dataset/radios/<label>/` alongside JSON provenance metadata

---

## 1. Install Computer Vision Dependencies

In the backend virtual environment:

```bash
cd backend
./.venv/bin/pip install torch torchvision pillow
```

> CPU-only Linux / Docker builds can install PyTorch CPU wheels to reduce container image size.

---

## 2. Dataset Organization Requirements

Place verified, de-identified medical images organized by pathology class subfolder:

```text
backend/data/dataset/radios/
  normal/
    img_001.jpg
    img_002.png
  pneumonie/
    img_003.jpg
  ...
```

Supported formats: `.jpg`, `.jpeg`, `.png`, `.webp`.

### Minimum Dataset Guidelines
- **Minimum required to run script**: at least 2 distinct class directories and >= 4 images total.
- **Recommended for meaningful validation**: at least 100+ verified images per pathology class across balanced demographics and imaging devices, strictly de-identified (no DICOM/EXIF PII).

---

## 3. Training the ResNet-18 Model

```bash
cd backend
./.venv/bin/python train_vision.py \
  --data-dir data/dataset/radios \
  --output-dir data \
  --epochs 15 \
  --batch-size 16 \
  --lr 0.001
```

Outputs saved to `backend/data/`:
- `medical_vision_model_v1.pth` — trained ResNet-18 `state_dict`
- `medical_vision_classes.json` — ordered class list matching output logits
- `vision_metrics.json` — train/validation split counts and validation accuracy

The FastAPI backend (`_find_vision_artifacts()` in `backend/main.py`) automatically detects `medical_vision_model_v1.pth` + `medical_vision_classes.json` in `backend/data/` (or `backend/`) on the next request and enables real inference on `POST /api/predict_image`.

---

## 4. Clinical Governance Notice

Any trained model output from `/api/predict_image` is strictly a **clinical decision-support aid** (`"Outil d'aide à la décision visuelle"`). It must be externally validated on an independent institutional test cohort before clinical use and never replaces physician judgment.
