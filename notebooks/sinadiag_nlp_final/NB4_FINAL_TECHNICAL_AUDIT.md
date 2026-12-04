# NB4 FINAL — Technical audit

> Experimental decision-support prototype. Not a validated medical device and not a diagnosis. Outputs require interpretation by a qualified clinician.

## Original problems addressed
1. **ML integration**: NB4 trained its own RF (not the NB1/NB3 artifact). Now: explicit loader/adapter for the NB1/NB3 model with strict schema, label and feature-order verification (`SINADIAG_RF_PATH`); otherwise the local model is kept and labelled; integration contract exported; nothing silently replaced.
2. **ML evaluation**: 97.6% on 42 rows overstated. Audit added: duplicates, test/train leakage, class balance, Wilson CI, out-of-fold CV on unique rows, confusion matrix; explicit statement that none of it is clinical evidence.
3. **NLP recall on paraphrases**: proximity rules + lay aliases (developed from the dev failures only); context layer (negated / uncertain / historical / hypothetical / family); persistence handling (`pas d'amélioration de la toux`); `ne … plus`.
4. **Evaluation honesty**: dev / partly-seen / clean held-out groups; v1 baseline recorded before changes; clean sets evaluated once; labels not edited afterwards.
5. **Semantic search**: five symptom-representation strategies compared on dev, verified on held-out; threshold chosen on dev (F0.5) with 0.65 evaluated explicitly; below-threshold near misses displayed (figure no longer looks empty).
6. **RAG**: five chunking strategies × two query modes; the dataset-profile chunk is analysed; selection on dev, verification on held-out; regression test on previously failing queries; FAISS reload parity verified.
7. **LLM**: REST `generateContent` (`x-goog-api-key` header), live model discovery, Ollama optional, labelled deterministic fallback; configured/unconfigured scenarios tested with mocked HTTP.
8. **Pipeline**: stable schema `nb4-result-v2`, per-stage status/errors, only CONFIRMED symptoms reach the ML model.
9. **Artifacts**: fixed names, manifest with checksums, round-trip verification of index, vocabulary/matcher, schema.

## Methodology
Subset provenance: dev = used to build rules; partly seen = written before v2 but inspected during development; clean = written after freezing the extractor and evaluated once. All notes/queries are author-written (AI-assisted), **not independent and not clinician-annotated**.

## Remaining limitations
* Not clinically validated; RF scores are uncalibrated and out-of-distribution for short notes; the dataset is synthetic-like and redundant.
* Rule-based negation/context: scope heuristics (commas, `et`/`ou`, terminators) can fail (e.g. feminine cue forms such as *éventuelle*, a family cue cut by `plaint`); temporality and severity are not modelled.
* Some French expressions map to the nearest dataset feature; dataset near-duplicate features are separated by wording only.
* Semantic/RAG evaluation sets are small and author-written; selection by dev MRR can be noisy.
* KB text is author-written, not clinician-reviewed; URLs verified only by the optional live check.
* Integration status: `VERIFIED against external_nb3_artifact:sinadiag_production/model.pkl (schema sha256=ea4f16af0bcb95e8..., 132 features, 41 classes)`; see `nb3_integration_contract.json`.
