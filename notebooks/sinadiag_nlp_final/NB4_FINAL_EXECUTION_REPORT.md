# NB4 FINAL — Execution report (2026-12-04T14:42:17.814411+00:00)

> Experimental decision-support prototype. Not a validated medical device and not a diagnosis. Outputs require interpretation by a qualified clinician.

## Environment
Python 3.13.11, numpy 2.4.0, pandas 2.3.3, scikit-learn 1.8.0, faiss 1.15.1; spaCy: loaded fr_core_news_sm (spaCy 3.8.18); embedder: paraphrase-multilingual-MiniLM-L12-v2.

## Machine learning (model source: `external_nb3_artifact:sinadiag_production/model.pkl`)
* Training rows 4920 -> unique 304 (93.8% duplicates removed); unique rows per class min/median/max: {'min': 5, 'median': 7.0, 'max': 10}.
* Testing.csv: 42 rows over 41 classes (≈1 per class); **41 rows are exact copies of a training row**. Accuracy 0.9762 (Wilson 95% CI (np.float64(0.8768), np.float64(0.9958))) — **not representative, not clinical evidence**.
* Out-of-fold CV on unique rows: accuracy 1.0, macro-F1 1.0, 5-fold, min class support 5 (per-class values are descriptive only; see `ml_evaluation.json`).
* Feature schema sha256 `ea4f16af0bcb95e8…`; order verified against the model. Display/verbatim label map exported.
* NB3: VERIFIED against external_nb3_artifact:sinadiag_production/model.pkl (schema sha256=ea4f16af0bcb95e8..., 132 features, 41 classes). Candidate NB1/NB3 files visible: ['../backend/data/classes.pkl', '../backend/data/feature_schema.json', '../backend/data/medical_vision_classes.json', '../backend/data/model.pkl', '../backend/data/symptoms.pkl', '../notebooks/shared_feature_schema.json', '../notebooks/sinadiag_model_v3/classes.pkl', '../notebooks/sinadiag_model_v3/feature_schema.json', '../notebooks/sinadiag_model_v3/model.pkl', '../notebooks/sinadiag_model_v3/symptoms.pkl', '../notebooks/sinadiag_production/classes.pkl', '../notebooks/sinadiag_production/feature_schema.json', '../notebooks/sinadiag_production/model.pkl', '../notebooks/sinadiag_production/model_xgb.pkl', '../notebooks/sinadiag_production/symptoms.pkl', 'shared_feature_schema.json', 'sinadiag_model_v3/classes.pkl', 'sinadiag_model_v3/feature_schema.json', 'sinadiag_model_v3/model.pkl', 'sinadiag_model_v3/symptoms.pkl', 'sinadiag_production/classes.pkl', 'sinadiag_production/feature_schema.json', 'sinadiag_production/model.pkl', 'sinadiag_production/model_xgb.pkl', 'sinadiag_production/symptoms.pkl'].

## NLP extraction (author-written notes; NOT independent validation)
| subset | notes | gold mentions | P | R | F1 | provenance |
|---|---|---|---|---|---|---|
| overall | 220 | 396 | 0.978 | 0.917 | 0.947 | - |
| A_dev_core | 66 | 209 | 0.981 | 1.000 | 0.991 | dev |
| B_dev_paraphrase | 26 | 38 | 1.000 | 0.947 | 0.973 | dev |
| C_dev_negation | 16 | 18 | 1.000 | 1.000 | 1.000 | dev |
| D_no_symptom | 4 | 0 | n/a | n/a | n/a | dev |
| H_heldout_checked | 47 | 56 | 1.000 | 0.607 | 0.756 | partly seen |
| K_clean_heldout_paraphrase | 30 | 42 | 0.971 | 0.786 | 0.868 | clean held-out |
| P_pipeline_cases | 3 | 14 | 1.000 | 1.000 | 1.000 | dev |
| X_context_checked | 16 | 11 | 1.000 | 1.000 | 1.000 | partly seen |
| Z_clean_heldout_context | 12 | 8 | 0.727 | 1.000 | 0.842 | clean held-out |

By provenance: {'dev': {'n_notes': 115, 'tp': 277, 'fp': 4, 'fn': 2, 'precision': 0.9858, 'recall': 0.9928, 'f1': 0.9893}, 'partly seen': {'n_notes': 63, 'tp': 45, 'fp': 0, 'fn': 22, 'precision': 1.0, 'recall': 0.6716, 'f1': 0.8036}, 'clean held-out': {'n_notes': 42, 'tp': 41, 'fp': 4, 'fn': 9, 'precision': 0.9111, 'recall': 0.82, 'f1': 0.8632}}
Baseline of the previous extractor (v1) on the frozen H/X sets: {'H_heldout_checked': {'precision': 1.0, 'recall': 0.4643, 'f1': 0.6341, 'n_gold': 56}, 'X_context_checked': {'precision': 0.5294, 'recall': 0.8182, 'f1': 0.6429, 'n_gold': 11}}.
Lexical coverage 132/132 features (100.0%) — this is **not** extraction accuracy.
Errors on the clean held-out sets (labels were deliberately NOT changed after evaluation; some may reflect annotation inconsistencies):
 id       false_positives                       false_negatives
K03 [continuous_sneezing]                                    []
K10                    []                         [weight_loss]
K14                    []                           [neck_pain]
K15                    []        [blurred_and_distorted_vision]
K16                    []                            [sweating]
K21                    [] [redness_of_eyes, watering_from_eyes]
K27                    []            [continuous_feel_of_urine]
K28                    []                [cold_hands_and_feets]
K29                    []                 [puffy_face_and_eyes]
Z03 [burning_micturition]                                    []
Z09          [high_fever]                                    []
Z12           [dizziness]                                    []

## Semantic search (selected on dev, reported on held-out; strategy `multi_vector`, threshold 0.8)
| strategy | dev MRR | held-out MRR | held-out top-1 | held-out top-3 |
|---|---|---|---|---|
| en_fr3 | 0.708 | 0.663 | 0.571 | 0.679 |
| en_only | 0.675 | 0.680 | 0.607 | 0.714 |
| fr_only | 0.656 | 0.555 | 0.429 | 0.607 |
| en_fr5 | 0.794 | 0.650 | 0.500 | 0.750 |
| multi_vector | 0.872 | 0.726 | 0.643 | 0.786 |

Final held-out: {'top1': 0.643, 'top3': 0.786, 'top5': 0.857, 'mrr': 0.726}  |  candidate 0.65 evaluated: dev {'threshold': 0.65, 'emitted': 27, 'precision_top1': 0.778, 'recall_top1': 0.75}, held-out {'threshold': 0.65, 'emitted': 26, 'precision_top1': 0.654, 'recall_top1': 0.607}.

## RAG (selected on dev: `text2` / `note+symptoms`)
| strategy / query mode | dev Hit@1/3/5 | dev MRR | held-out Hit@1/3/5 | held-out MRR |
|---|---|---|---|---|
| all3 / note | 0.51/0.81/0.92 | 0.668 | 0.57/0.79/0.86 | 0.700 |
| all3 / note+symptoms | 0.62/0.86/0.89 | 0.748 | 0.57/0.82/0.93 | 0.731 |
| text2 / note | 0.57/0.86/0.95 | 0.714 | 0.61/0.82/0.86 | 0.728 |
| text2 / note+symptoms | 0.68/0.89/0.89 | 0.787 | 0.61/0.86/1.00 | 0.745 |
| fields4 / note | 0.54/0.81/0.89 | 0.688 | 0.54/0.82/0.86 | 0.685 |
| fields4 / note+symptoms | 0.62/0.84/0.89 | 0.744 | 0.50/0.82/0.96 | 0.678 |
| manif_only / note | 0.51/0.76/0.89 | 0.668 | 0.54/0.82/0.86 | 0.705 |
| manif_only / note+symptoms | 0.62/0.86/0.95 | 0.752 | 0.46/0.82/0.93 | 0.665 |
| single / note | 0.51/0.70/0.81 | 0.634 | 0.54/0.89/0.89 | 0.682 |
| single / note+symptoms | 0.65/0.76/0.81 | 0.732 | 0.64/0.86/0.93 | 0.761 |

Originally failing queries now in top-3: 6/13. URL check: 62/62 reachable.

## LLM
Provider at start-up: `fallback_template` (is_llm=False). Mocked scenarios: {'unconfigured': ('fallback_template', False), 'configured_valid_json': ('gemini', True), 'configured_invalid_json': ('fallback_template', False), 'configured_timeout': ('fallback_template', False), 'configured_blocked': ('fallback_template', False), 'real_call': 'not run (no GEMINI_API_KEY configured)'}.

## Pipeline test cases (notes unchanged)
### Case 1
* status: `ok` | stage status: {'nlp': 'ok', 'semantic': 'ok', 'ml': 'ok', 'rag': 'ok', 'llm': 'ok'}
* confirmed symptoms: ['high_fever', 'chills', 'sweating', 'fatigue']
* ML top-3 (uncalibrated RF vote share): [('Heart attack', 0.15), ('Malaria', 0.15), ('Allergy', 0.14)]
* semantic suggestions (unconfirmed): none above threshold
* RAG top-3 (cosine): [('Malaria', 0.6248), ('Common cold', 0.5397), ('Tuberculosis', 0.5239)]
* commentary: provider `fallback_template`, is_llm=False
* warnings: ['Top score is low (0.15): no class dominates; treat as non-informative.', 'Top-2 scores are nearly tied: ranking is not meaningful.']
### Case 2
* status: `ok` | stage status: {'nlp': 'ok', 'semantic': 'ok', 'ml': 'ok', 'rag': 'ok', 'llm': 'ok'}
* confirmed symptoms: ['chest_pain', 'breathlessness', 'palpitations', 'swollen_legs', 'obesity']
* ML top-3 (uncalibrated RF vote share): [('Heart attack', 0.364), ('Varicose veins', 0.256), ('Hypoglycemia', 0.134)]
* semantic suggestions (unconfirmed): none above threshold
* RAG top-3 (cosine): [('Heart attack (myocardial infarction)', 0.6002), ('Hyperthyroidism', 0.5343), ('Hypothyroidism', 0.5342)]
* commentary: provider `fallback_template`, is_llm=False
* warnings: []
### Case 3
* status: `ok` | stage status: {'nlp': 'ok', 'semantic': 'ok', 'ml': 'ok', 'rag': 'ok', 'llm': 'ok'}
* confirmed symptoms: ['excessive_hunger', 'polyuria', 'fatigue', 'weight_loss', 'blurred_and_distorted_vision']
* ML top-3 (uncalibrated RF vote share): [('Diabetes', 0.452), ('Jaundice', 0.1), ('Migraine', 0.076)]
* semantic suggestions (unconfirmed): none above threshold
* RAG top-3 (cosine): [('Diabetes mellitus', 0.6719), ('Hyperthyroidism', 0.6216), ('Hypothyroidism', 0.6105)]
* commentary: provider `fallback_template`, is_llm=False
* warnings: []

## Not tested / limits of this run
Gemini real call runs only when a valid GEMINI_API_KEY is configured; Ollama not expected on Kaggle; external model integration: VERIFIED against external_nb3_artifact:sinadiag_production/model.pkl (schema sha256=ea4f16af0bcb95e8..., 132 features, 41 classes).
