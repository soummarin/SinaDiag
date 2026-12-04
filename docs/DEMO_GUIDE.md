# SinaDiag — AI-Powered Clinical Decision Support Platform (Live Demo Guide)

Use this reliable workflow to demonstrate SinaDiag's Full-Stack Software Engineering and AI capabilities cleanly.

---

## 1. Isolated Clean Demo Startup (Recommended for Demos)

Launch the backend against a clean temporary database so personal or local test records stay isolated:

```bash
# Terminal 1 — Backend API (:8000)
cd backend
source .venv/bin/activate
export JWT_SECRET="$(openssl rand -hex 32)"
python create_admin.py --email demo.doctor@sinadiag.local --first-name Nadia --last-name Mansouri
uvicorn main:app --host 127.0.0.1 --port 8000 --workers 1
```

```bash
# Terminal 2 — Frontend (:8080)
npm run dev
```

Open `http://localhost:8080/login`.

---

## 2. Core Walkthrough Scenarios

### Scenario A — Authentication & Security (`/login`)
- Sign in with your provisioned clinician account (`demo.doctor@sinadiag.local`).
- Verify redirection to the **Tableau de Bord** (`/`), active `"Système Actif"` status indicator, and live database KPIs.
- *(Optional if SMTP is configured)*: demonstrate 6-digit email 2FA challenge before token issuance.

### Scenario B — Clinical Consultation, NLP Extraction & Counterfactual XAI (`/consultation`)
1. Open **Consultation IA** in the sidebar (`132` canonical symptoms · `41` pathologies).
2. In **Extraction automatique par NLP**, paste:
   > `Patient fébrile avec toux sèche, douleur thoracique et essoufflement.`
3. Click **Extraire NLP** — the bilingual FR/EN extractor maps recognized clinical expressions to canonical `Training.csv` column names and activates those switches automatically.
4. Click **Analyser** — observe:
   - Ranked diagnostic hypotheses with explicit note that scores represent **uncalibrated Random Forest vote shares**.
   - **Explicabilité XAI (contribution)** showing live counterfactual `delta_confidence` when removing each active symptom alongside global feature importance.
   - **RAG Clinical Context** displaying specialty, recommended exams (`Radiographie thoracique`, `CRP`, etc.), and clinical red flags.
5. Click **Générer le rapport clinique IA** to inspect and export a downloadable `.txt` clinical summary.

### Scenario C — Deep Learning Chest X-Ray Analysis (`/scanner`)
1. Open **Scanner IA** (`/scanner`).
2. Confirm the status card shows **`EfficientNet-B3`** active with classes `NORMAL, PNEUMONIA` *(when `medical_vision_model_v1.pth` is present; otherwise it transparently displays `"Modèle Vision Non Déployé"` without fabricating predictions)*.
3. Upload a chest X-ray image (`.jpg`, `.png`, `.webp` under `10 Mo`), optionally enter clinical symptoms context, and click **Lancer la validation & l'analyse IA**.
4. Inspect live PyTorch softmax class probabilities (`NORMAL` vs `PNEUMONIA`) and the explicit clinical disclaimer.

### Scenario D — Bilingual Assistant: NLP + TF-IDF Semantic Matching + RAG (`/assistant`)
1. Open **Assistant IA** (`/assistant`) and check the top **Pipeline actif** status bar (`NLP`, `RF + XAI`, `RAG`, and active LLM/fallback mode).
2. Click **Profil métabolique** (or paste):
   > `Faim excessive, polyurie, fatigue chronique, vision floue et perte de poids.`
3. Observe clearly separated sections in the response:
   - **Detected symptoms** + any **TF-IDF semantic matches** with cosine similarity scores.
   - **Random Forest top predictions** (`Diabetes`, etc.) labeled as uncalibrated vote shares.
   - **XAI marginal contributions** and **RAG specialty exams/red flags**.
   - Transparent footer attribution:
     - **Without `GEMINI_API_KEY` or Ollama:** labeled explicitly as **`Fallback RAG déterministe (sans LLM)`**.
     - **With `GEMINI_API_KEY` set (or local Ollama running):** shows **`Gemini Flash`** or **`Ollama (<model>)`** real LLM synthesis grounded on the retrieved clinical context.

---

## 3. Differentiating Real Inference vs Fallback vs Mocked Tests

| Component | Live App Behavior (Default Local) | Mocked Test Suite Verification |
|---|---|---|
| Tabular ML + XAI | **Real** `RandomForestClassifier` inference (`backend/data/model.pkl`) + counterfactual attribution | Verified via `pytest backend/tests/test_api.py` & `test_schema_integration.py` |
| Vision CNN | **Real** PyTorch `EfficientNet-B3` inference when `.pth` exists; honest unavailable notice when absent | Fallback tested in `test_api.py` & `scanner.test.tsx`; real inference tested via live smoke test |
| RAG Clinical Guidelines | **Real** TF-IDF cosine retrieval (backend) / FAISS FlatIP (`NB4`) over 41 pathologies | Verified in `test_api.py` + NB4 FAISS round-trip parity check |
| LLM Synthesis | **Real** Gemini / Ollama call when key or daemon is active; **Deterministic RAG Fallback** otherwise (explicitly badged) | 5 Gemini failure/success modes mocked cleanly in NB4 Cell #38 |
