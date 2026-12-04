"""
SinaDiag AI, XAI, NLP & RAG Engine (v3.1)
- Bilingual FR/EN NLP symptom extraction (spaCy lemmatization + regex + TF-IDF char n-gram cosine similarity)
- Explainable AI (XAI) local counterfactual leave-one-out feature attribution on RandomForest predictions
- Clinical RAG knowledge base covering all 41 dataset pathologies indexed via TF-IDF cosine retrieval
- LLM Gateway: Ollama -> Google Gemini -> Grounded RAG clinical synthesis fallback
"""

from __future__ import annotations

import logging
import os
import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple

import httpx
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger("sinadiag.ai")

# ─── Optional spaCy Lazy Loader ───────────────────────────────────────────────

_spacy_nlp = None
_spacy_loaded = False
_spacy_available = False


def get_spacy_nlp():
    """Lazily load spaCy French model, falling back cleanly if absent."""
    global _spacy_nlp, _spacy_loaded, _spacy_available
    if _spacy_loaded:
        return _spacy_nlp
    _spacy_loaded = True
    try:
        import spacy  # type: ignore

        try:
            _spacy_nlp = spacy.load("fr_core_news_sm")
        except OSError:
            _spacy_nlp = spacy.blank("fr")
        _spacy_available = True
        logger.info("spaCy initialized (%s)", _spacy_nlp.lang)
    except ImportError:
        _spacy_available = False
        logger.info("spaCy not installed; using regex + TF-IDF semantic extraction.")
    return _spacy_nlp


def is_spacy_available() -> bool:
    get_spacy_nlp()
    return _spacy_available


def _strip_accents(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c))


def _normalize_for_match(text: str) -> str:
    cleaned = re.sub(r"[,;.:!?()\[\]/'’\"-]+", " ", text.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


# ─── Comprehensive Bilingual FR/EN Symptom Map (132 Dataset Symptoms) ─────────
# Note exact column names from Training.csv (including 'spotting_ urination',
# 'foul_smell_of urine', 'dischromic _patches').

FR_SYMPTOM_MAP: Dict[str, str] = {
    # Peau & Dermatologie
    "demangeaisons": "itching",
    "demangeaison": "itching",
    "prurit": "itching",
    "gratte": "itching",
    "eruption cutanee": "skin_rash",
    "eruption": "skin_rash",
    "boutons": "skin_rash",
    "plaques rouges": "skin_rash",
    "rash": "skin_rash",
    "eruptions nodulaires": "nodal_skin_eruptions",
    "eruption nodulaire": "nodal_skin_eruptions",
    "nodules cutanes": "nodal_skin_eruptions",
    "taches depigmentees": "dischromic _patches",
    "taches dyschromiques": "dischromic _patches",
    "boutons de pus": "pus_filled_pimples",
    "pustules": "pus_filled_pimples",
    "acne": "pus_filled_pimples",
    "points noirs": "blackheads",
    "comedons": "blackheads",
    "croute": "scurring",
    "croutes": "scurring",
    "peau qui pele": "skin_peeling",
    "desquamation": "skin_peeling",
    "squames argentees": "silver_like_dusting",
    "poussiere argentee": "silver_like_dusting",
    "petits creux ongles": "small_dents_in_nails",
    "ongles piques": "small_dents_in_nails",
    "inflammation des ongles": "inflammatory_nails",
    "ampoules": "blister",
    "cloques": "blister",
    "vesicules": "blister",
    "plaie rouge nez": "red_sore_around_nose",
    "lesion autour du nez": "red_sore_around_nose",
    "croute jaune": "yellow_crust_ooze",
    "suintement croute jaune": "yellow_crust_ooze",
    "taches rouges sur le corps": "red_spots_over_body",
    "petechies": "red_spots_over_body",
    "ecchymoses": "bruising",
    "bleus": "bruising",
    "ongles cassants": "brittle_nails",
    # Signes généraux
    "fievre elevee": "high_fever",
    "forte fievre": "high_fever",
    "fievre": "high_fever",
    "temperature elevee": "high_fever",
    "fievre legere": "mild_fever",
    "febricule": "mild_fever",
    "frissons": "shivering",
    "frisson": "shivering",
    "frissonnement": "chills",
    "tremblements": "shivering",
    "sueurs": "sweating",
    "transpiration": "sweating",
    "transpiration excessive": "sweating",
    "fatigue": "fatigue",
    "asthenie": "fatigue",
    "epuisement": "fatigue",
    "malaise": "malaise",
    "malaise general": "malaise",
    "lethargie": "lethargy",
    "somnolence": "lethargy",
    "agitation": "restlessness",
    "deshydratation": "dehydration",
    "perte de poids": "weight_loss",
    "amaigrissement": "weight_loss",
    "prise de poids": "weight_gain",
    "perte d appetit": "loss_of_appetite",
    "anorexie": "loss_of_appetite",
    "appetit augmente": "increased_appetite",
    "faim excessive": "excessive_hunger",
    "polyphagie": "excessive_hunger",
    "yeux enfonces": "sunken_eyes",
    "teint toxique": "toxic_look_(typhos)",
    "ganglions enfles": "swelled_lymph_nodes",
    "adenopathie": "swelled_lymph_nodes",
    # Respiratoire / ORL
    "eternuements continus": "continuous_sneezing",
    "eternuement": "continuous_sneezing",
    "eternuements": "continuous_sneezing",
    "toux": "cough",
    "toux persistante": "cough",
    "toux seche": "cough",
    "toux grasse": "cough",
    "essoufflement": "breathlessness",
    "dyspnee": "breathlessness",
    "difficultes respiratoires": "breathlessness",
    "mal a respirer": "breathlessness",
    "manque de souffle": "breathlessness",
    "glaires": "phlegm",
    "expectorations": "phlegm",
    "expectorations muqueuses": "mucoid_sputum",
    "crachats muqueux": "mucoid_sputum",
    "crachats rouilles": "rusty_sputum",
    "crachats sanguinolents": "blood_in_sputum",
    "hemoptysie": "blood_in_sputum",
    "crachat de sang": "blood_in_sputum",
    "irritation de la gorge": "throat_irritation",
    "mal de gorge": "throat_irritation",
    "gorge irritee": "throat_irritation",
    "plaques dans la gorge": "patches_in_throat",
    "pression sinusienne": "sinus_pressure",
    "sinusite": "sinus_pressure",
    "nez qui coule": "runny_nose",
    "rhinorrhee": "runny_nose",
    "congestion nasale": "congestion",
    "nez bouche": "congestion",
    "perte d odorat": "loss_of_smell",
    "anosmie": "loss_of_smell",
    "douleur thoracique": "chest_pain",
    "douleur a la poitrine": "chest_pain",
    "douleur poitrine": "chest_pain",
    # Digestif / Hépatique
    "ulceres sur la langue": "ulcers_on_tongue",
    "aphtes langue": "ulcers_on_tongue",
    "douleur estomac": "stomach_pain",
    "mal a l estomac": "stomach_pain",
    "acidite": "acidity",
    "brulures d estomac": "acidity",
    "reflux": "acidity",
    "indigestion": "indigestion",
    "vomissements": "vomiting",
    "vomissement": "vomiting",
    "nausees": "nausea",
    "nausee": "nausea",
    "constipation": "constipation",
    "douleur abdominale": "abdominal_pain",
    "douleurs abdominales": "abdominal_pain",
    "mal au ventre": "abdominal_pain",
    "douleur ventre": "belly_pain",
    "diarrhee": "diarrhoea",
    "selles liquides": "diarrhoea",
    "gaz intestinaux": "passage_of_gases",
    "ballonnements": "passage_of_gases",
    "gonflement de l estomac": "swelling_of_stomach",
    "distension abdominale": "distention_of_abdomen",
    "ascite": "fluid_overload.1",
    "surcharge hydrique": "fluid_overload.1",
    "hemorragie gastrique": "stomach_bleeding",
    "douleur a la defecation": "pain_during_bowel_movements",
    "douleur anale": "pain_in_anal_region",
    "selles sanglantes": "bloody_stool",
    "sang dans les selles": "bloody_stool",
    "demangeaisons anales": "irritation_in_anus",
    "prurit anal": "irritation_in_anus",
    "peau jaune": "yellowish_skin",
    "jaunisse": "yellowish_skin",
    "ictere": "yellowish_skin",
    "yeux jaunes": "yellowing_of_eyes",
    "sclerotiques jaunes": "yellowing_of_eyes",
    "urines foncees": "dark_urine",
    "urines sombres": "dark_urine",
    "urine jaune": "yellow_urine",
    "insuffisance hepatique aigue": "acute_liver_failure",
    "demangeaisons internes": "internal_itching",
    # Urinaire / Endocrinien
    "brulures en urinant": "burning_micturition",
    "brulure miction": "burning_micturition",
    "dysurie": "burning_micturition",
    "saignement urinaire": "spotting_ urination",
    "gene vesicale": "bladder_discomfort",
    "inconfort vessie": "bladder_discomfort",
    "urine malodorante": "foul_smell_of urine",
    "envie continue d uriner": "continuous_feel_of_urine",
    "pollakiurie": "continuous_feel_of_urine",
    "polyurie": "polyuria",
    "urines frequentes": "polyuria",
    "glycemie irreguliere": "irregular_sugar_level",
    "sucre irregulier": "irregular_sugar_level",
    "thyroide hypertrophiee": "enlarged_thyroid",
    "goitre": "enlarged_thyroid",
    "menstruations anormales": "abnormal_menstruation",
    "regles irregulieres": "abnormal_menstruation",
    "obesite": "obesity",
    "surpoids": "obesity",
    "mains et pieds froids": "cold_hands_and_feets",
    "mains froides": "cold_hands_and_feets",
    "pieds froids": "cold_hands_and_feets",
    # Cardiovasculaire
    "palpitations": "palpitations",
    "tachycardie": "fast_heart_rate",
    "coeur rapide": "fast_heart_rate",
    "rythme cardiaque rapide": "fast_heart_rate",
    "jambes enflees": "swollen_legs",
    "oedeme des jambes": "swollen_legs",
    "vaisseaux sanguins gonfles": "swollen_blood_vessels",
    "varices mollet": "prominent_veins_on_calf",
    "veines saillantes mollet": "prominent_veins_on_calf",
    "extremites enflees": "swollen_extremeties",
    # Neurologique / Ophtalmologie / Psychiatrie
    "maux de tete": "headache",
    "mal a la tete": "headache",
    "cephalees": "headache",
    "cephalee": "headache",
    "migraine": "headache",
    "vertiges": "dizziness",
    "vertige": "dizziness",
    "etourdissements": "dizziness",
    "sensation de rotation": "spinning_movements",
    "perte d equilibre": "loss_of_balance",
    "instabilite": "unsteadiness",
    "faiblesse d un cote du corps": "weakness_of_one_body_side",
    "hemiparesie": "weakness_of_one_body_side",
    "troubles de l elocution": "slurred_speech",
    "dysarthrie": "slurred_speech",
    "confusion": "altered_sensorium",
    "conscience alteree": "altered_sensorium",
    "manque de concentration": "lack_of_concentration",
    "coma": "coma",
    "vision floue": "blurred_and_distorted_vision",
    "troubles visuels": "visual_disturbances",
    "douleur derriere les yeux": "pain_behind_the_eyes",
    "yeux rouges": "redness_of_eyes",
    "larmoiement": "watering_from_eyes",
    "yeux qui pleurent": "watering_from_eyes",
    "visage et yeux gonfles": "puffy_face_and_eyes",
    "levres seches et picotements": "drying_and_tingling_lips",
    "anxiete": "anxiety",
    "sautes d humeur": "mood_swings",
    "depression": "depression",
    "irritabilite": "irritability",
    # Musculo-squelettique
    "douleurs articulaires": "joint_pain",
    "douleur articulaire": "joint_pain",
    "arthralgie": "joint_pain",
    "douleur dorsale": "back_pain",
    "mal de dos": "back_pain",
    "lombalgie": "back_pain",
    "douleur au cou": "neck_pain",
    "cervicalgie": "neck_pain",
    "raideur de la nuque": "stiff_neck",
    "nuque raide": "stiff_neck",
    "douleur au genou": "knee_pain",
    "gonalgie": "knee_pain",
    "douleur a la hanche": "hip_joint_pain",
    "faiblesse des membres": "weakness_in_limbs",
    "faiblesse musculaire": "muscle_weakness",
    "fonte musculaire": "muscle_wasting",
    "douleurs musculaires": "muscle_pain",
    "myalgie": "muscle_pain",
    "articulations enflees": "swelling_joints",
    "raideur des mouvements": "movement_stiffness",
    "crampes": "cramps",
    "marche douloureuse": "painful_walking",
    # Antécédents
    "antecedents familiaux": "family_history",
    "consommation d alcool": "history_of_alcohol_consumption",
    "transfusion sanguine": "receiving_blood_transfusion",
    "injections non steriles": "receiving_unsterile_injections",
    "rapports extraconjugaux": "extra_marital_contacts",
    # English direct aliases
    "fever": "high_fever",
    "high fever": "high_fever",
    "mild fever": "mild_fever",
    "cough": "cough",
    "nausea": "nausea",
    "vomiting": "vomiting",
    "fatigue": "fatigue",
    "headache": "headache",
    "chest pain": "chest_pain",
    "back pain": "back_pain",
    "diarrhea": "diarrhoea",
    "diarrhoea": "diarrhoea",
    "dizziness": "dizziness",
    "itching": "itching",
    "skin rash": "skin_rash",
    "rash": "skin_rash",
    "joint pain": "joint_pain",
    "weight loss": "weight_loss",
    "breathlessness": "breathlessness",
    "shortness of breath": "breathlessness",
    "sweating": "sweating",
    "depression": "depression",
    "anxiety": "anxiety",
}

# Build normalized map once at import time
_NORMALIZED_PHRASE_MAP: Dict[str, str] = {
    _normalize_for_match(_strip_accents(k)): v for k, v in FR_SYMPTOM_MAP.items()
}


# ─── Semantic TF-IDF Symptom Index ────────────────────────────────────────────

class _SemanticSymptomMatcher:
    """Character n-gram TF-IDF index over FR+EN symptom phrases for fuzzy semantic matching."""

    def __init__(self, feature_cols: List[str]):
        self.feature_cols = feature_cols
        col_set = set(feature_cols)
        # Aggregate bilingual descriptors per canonical symptom
        docs_by_col: Dict[str, List[str]] = {c: [c.replace("_", " ")] for c in feature_cols}
        for phrase, col in FR_SYMPTOM_MAP.items():
            if col in col_set:
                docs_by_col[col].append(_strip_accents(phrase))
        self.cols = feature_cols
        self.corpus = [" ".join(docs_by_col[c]) for c in self.cols]
        self.vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), lowercase=True)
        self.matrix = self.vectorizer.fit_transform(self.corpus) if self.cols else None

    def match_chunks(self, text: str, threshold: float = 0.48) -> List[Tuple[str, float]]:
        if self.matrix is None or not text.strip():
            return []
        chunks = [
            _normalize_for_match(_strip_accents(part))
            for part in re.split(r"[,.;:!?\n]+|\bet\b|\bavec\b|\band\b|\bwith\b", text)
            if len(part.strip()) >= 4
        ]
        if not chunks:
            return []
        q_vecs = self.vectorizer.transform(chunks)
        sims = cosine_similarity(q_vecs, self.matrix)
        best: Dict[str, float] = {}
        for row_idx in range(sims.shape[0]):
            top_idx = int(np.argmax(sims[row_idx]))
            score = float(sims[row_idx, top_idx])
            if score >= threshold:
                col = self.cols[top_idx]
                if score > best.get(col, 0.0):
                    best[col] = round(score, 3)
        return sorted(best.items(), key=lambda x: x[1], reverse=True)


_semantic_matcher_cache: Optional[Tuple[Tuple[str, ...], _SemanticSymptomMatcher]] = None


def _get_semantic_matcher(feature_cols: List[str]) -> _SemanticSymptomMatcher:
    global _semantic_matcher_cache
    key = tuple(feature_cols)
    if _semantic_matcher_cache is None or _semantic_matcher_cache[0] != key:
        _semantic_matcher_cache = (key, _SemanticSymptomMatcher(feature_cols))
    return _semantic_matcher_cache[1]


def extract_symptoms_from_text(text: str, feature_cols: List[str]) -> Dict[str, Any]:
    """
    Hybrid NLP extraction pipeline:
    1. Bilingual FR/EN phrase matching (accent-tolerant)
    2. Direct column name matching
    3. spaCy French lemmatization (when spaCy is installed)
    4. TF-IDF character n-gram semantic fallback for unseen paraphrases
    """
    if not feature_cols:
        return {"detected_symptoms": [], "semantic_matches": [], "method": "unavailable"}

    col_set = set(feature_cols)
    norm_text = _normalize_for_match(_strip_accents(text))
    detected: set[str] = set()
    used_strategies: List[str] = []

    def _scan_text(target: str) -> None:
        for phrase, col in _NORMALIZED_PHRASE_MAP.items():
            if col in col_set and re.search(rf"\b{re.escape(phrase)}\b", target):
                detected.add(col)
        for col in feature_cols:
            readable = re.sub(r"\s+", " ", col.replace("_", " ").lower()).strip()
            if len(readable) >= 4 and re.search(rf"\b{re.escape(readable)}\b", target):
                detected.add(col)

    _scan_text(norm_text)
    if detected:
        used_strategies.append("vocabulary+regex")

    nlp = get_spacy_nlp()
    if nlp is not None:
        doc = nlp(text.lower())
        lemmatized = _normalize_for_match(_strip_accents(" ".join(t.lemma_ or t.text for t in doc)))
        before = len(detected)
        _scan_text(lemmatized)
        if len(detected) > before or not used_strategies:
            used_strategies.append("spacy_lemma")

    # Semantic TF-IDF matching on remaining clauses
    semantic_hits = _get_semantic_matcher(feature_cols).match_chunks(text, threshold=0.50)
    semantic_added: List[Dict[str, Any]] = []
    for col, score in semantic_hits:
        if col not in detected and score >= 0.56:
            detected.add(col)
            semantic_added.append({"symptom": col, "similarity": score})
    if semantic_added:
        used_strategies.append("tfidf_semantic")

    return {
        "detected_symptoms": sorted(detected),
        "semantic_matches": semantic_added,
        "method": "+".join(used_strategies) if used_strategies else "none",
    }


# ─── Clinical RAG Knowledge Base (All 41 Pathologies) ─────────────────────────

CLINICAL_KB: Dict[str, Dict[str, Any]] = {
    "(vertigo) Paroymsal  Positional Vertigo": {
        "specialty": "ORL / Neurologie",
        "summary": "Vertige positionnel paroxystique bénin déclenché par les mouvements de la tête (otolithes dans les canaux semi-circulaires).",
        "recommended_exams": ["Manœuvre de Dix-Hallpike", "Examen neurologique vestibulaire", "Audiogramme si surdité associée"],
        "red_flags": ["Déficit moteur/sensitif", "Céphalée brutale", "Diplopie ou dysarthrie (exclure AVC vertébro-basilaire)"],
    },
    "AIDS": {
        "specialty": "Infectiologie",
        "summary": "Stade avancé de l'infection par le VIH caractérisé par une immunodépression cellulaire sévère et des infections opportunistes.",
        "recommended_exams": ["Sérologie VIH (ELISA + Western Blot)", "Numération des CD4 et charge virale ARN-VIH", "Bilan des infections opportunistes"],
        "red_flags": ["Dyspnée fébrile sévère (pneumocystose)", "Troubles neurologiques (toxoplasmose)", "Déshydratation aiguë"],
    },
    "Acne": {
        "specialty": "Dermatologie",
        "summary": "Dermatose inflammatoire chronique du follicule pilo-sébacé (comédons, papules, pustules).",
        "recommended_exams": ["Examen dermatologique clinique", "Bilan hormonal si signes d'hyperandrogénie chez la femme"],
        "red_flags": ["Acné fulminante fébrile", "Signes d'infection bactérienne profonde"],
    },
    "Alcoholic hepatitis": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Inflammation aiguë ou subaiguë du foie secondaire à une intoxication alcoolique chronique.",
        "recommended_exams": ["Bilan hépatique (ASAT/ALAT, bilirubine, GGT)", "TP / INR (score de Maddrey)", "Échographie abdominale"],
        "red_flags": ["Encéphalopathie hépatique", "Ascite tendue ou hémorragie digestive", "Ictère profond avec insuffisance rénale"],
    },
    "Allergy": {
        "specialty": "Allergologie",
        "summary": "Réaction d'hypersensibilité immunologique à un allergène environnemental, alimentaire ou médicamenteux.",
        "recommended_exams": ["Tests cutanés (Prick-tests)", "Dosage des IgE spécifiques", "NFS (éosinophilie)"],
        "red_flags": ["Œdème de Quincke / dyspnée laryngée", "Hypotension artérielle (choc anaphylactique)"],
    },
    "Arthritis": {
        "specialty": "Rhumatologie",
        "summary": "Atteinte inflammatoire articulaire (polyarthrite rhumatoïde, arthrite réactionnelle ou microcristalline).",
        "recommended_exams": ["CRP / VS", "Facteur rhumatoïde et anti-CCP", "Radiographies articulaires comparatives"],
        "red_flags": ["Monoarthrite aiguë fébrile (exclure arthrite septique en urgence)"],
    },
    "Bronchial Asthma": {
        "specialty": "Pneumologie",
        "summary": "Maladie inflammatoire chronique des bronches avec hyperréactivité bronchique et obstruction réversible.",
        "recommended_exams": ["EFR / Spirométrie avec test de réversibilité", "Débit expiratoire de pointe (DEP)", "Radiographie thoracique"],
        "red_flags": ["Silence auscultatoire", "Impossibilité de parler", "SpO2 < 92% (asthme aigu grave)"],
    },
    "Cervical spondylosis": {
        "specialty": "Rhumatologie / Neurologie",
        "summary": "Arthrose dégénérative du rachis cervical pouvant comprimer les racines nerveuses ou la moelle.",
        "recommended_exams": ["Radiographie cervicale (F/P)", "IRM cervicale si déficit radiculaire ou myélopathie"],
        "red_flags": ["Signes pyramidaux / faiblesse des 4 membres", "Troubles sphinctériens (compression médullaire)"],
    },
    "Chicken pox": {
        "specialty": "Infectiologie / Médecine générale",
        "summary": "Primo-infection par le virus varicelle-zona (VZV) avec éruption vésiculeuse diffuse prurigineuse en plusieurs poussées.",
        "recommended_exams": ["Diagnostic clinique typique", "PCR VZV si présentation atypique ou sujet immunodéprimé"],
        "red_flags": ["Pneumopathie varicelleuse", "Ataxie cérébelleuse", "Surinfection bactérienne cutanée sévère"],
    },
    "Chronic cholestasis": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Rétention biliaire prolongée entraînant prurit, ictère, urines foncées et malabsorption lipidique.",
        "recommended_exams": ["PAL, GGT, bilirubine conjuguée", "Échographie des voies biliaires", "Bili-IRM / anticorps antimitochondries"],
        "red_flags": ["Angiocholite aiguë (fièvre + frissons + ictère)", "Insuffisance hépatocellulaire"],
    },
    "Common Cold": {
        "specialty": "Médecine générale / ORL",
        "summary": "Infection virale aiguë bénigne des voies aériennes supérieures (rhinovirus, coronavirus saisonniers).",
        "recommended_exams": ["Évaluation clinique simple (examens complémentaires rarement nécessaires)"],
        "red_flags": ["Fièvre persistante > 5 jours", "Dyspnée ou douleur thoracique (surinfection bactérienne)"],
    },
    "Dengue": {
        "specialty": "Infectiologie",
        "summary": "Arbovirose virale aiguë transmise par Aedes provoquant fièvre élevée, céphalées rétro-orbitaires et arthromyalgies.",
        "recommended_exams": ["Antigène NS1 (J1-J5) ou sérologie IgM/IgG", "NFS quotidienne (plaquettes, hématocrite)", "Transaminases"],
        "red_flags": ["Chute brutale des plaquettes / saignements", "Douleur abdominale intense", "Hypotension (dengue sévère)"],
    },
    "Diabetes": {
        "specialty": "Endocrinologie",
        "summary": "Trouble métabolique chronique caractérisé par une hyperglycémie (insulinopénie ou insulinorésistance).",
        "recommended_exams": ["Glycémie à jeun et HbA1c", "Bandelette urinaire (cétonurie, glycosurie)", "Bilan rénal et fond d'œil"],
        "red_flags": ["Haleine cétonique, respiration de Kussmaul, déshydratation (acidocétose)", "Troubles de conscience"],
    },
    "Dimorphic hemmorhoids(piles)": {
        "specialty": "Proctologie / Gastro-entérologie",
        "summary": "Dilatation pathologique des plexus veineux hémorroïdaires internes et/ou externes.",
        "recommended_exams": ["Examen proctologique et anuscopie", "NFS si rectorragies abondantes", "Coloscopie si âge > 50 ans"],
        "red_flags": ["Thrombose hémorroïdaire hyperalgique nécrotique", "Anémie sévère sur saignements"],
    },
    "Drug Reaction": {
        "specialty": "Pharmacovigilance / Médecine interne",
        "summary": "Effet indésirable ou réaction d'hypersensibilité à un médicament récemment introduit.",
        "recommended_exams": ["Revue chronologique des prises médicamenteuses", "NFS (éosinophilie), bilan hépatique et rénal"],
        "red_flags": ["Décollement bulleux / atteinte muqueuse (Stevens-Johnson / Lyell)", "Œdème laryngé", "DRESS"],
    },
    "Fungal infection": {
        "specialty": "Dermatologie",
        "summary": "Mycose superficielle cutanée, unguéale ou muqueuse due à des dermatophytes ou levures.",
        "recommended_exams": ["Examen à la lampe de Wood", "Prélèvement mycologique (examen direct + culture)"],
        "red_flags": ["Extension rapide chez sujet immunodéprimé", "Surinfection bactérienne"],
    },
    "GERD": {
        "specialty": "Gastro-entérologie",
        "summary": "Reflux gastro-œsophagien caractérisé par la remontée acide gastrique causant pyrosis et régurgitations.",
        "recommended_exams": ["Fibroscopie œso-gastro-duodénale si > 50 ans ou signes d'alarme", "pH-métrie si atypique"],
        "red_flags": ["Dysphagie progressive", "Hématémèse / méléna", "Amaigrissement inexpliqué"],
    },
    "Gastroenteritis": {
        "specialty": "Médecine générale / Gastro-entérologie",
        "summary": "Inflammation aiguë du tube digestif (virale ou bactérienne) avec diarrhée, nausées et vomissements.",
        "recommended_exams": ["Évaluation de l'hydratation", "Ionogramme et créatinine si déshydratation", "Coproculture si diarrhée fébrile/sanglante"],
        "red_flags": ["Déshydratation sévère / pli cutané persistant", "Selles glairo-sanglantes fébriles", "Troubles de conscience"],
    },
    "Heart attack": {
        "specialty": "Cardiologie (Urgences)",
        "summary": "Syndrome coronarien aigu dû à l'occlusion d'une artère coronaire entraînant une ischémie myocardique.",
        "recommended_exams": ["ECG 12 dérivations en extrême urgence (< 10 min)", "Troponine ultrasensible", "Coronarographie"],
        "red_flags": ["URGENCE VITALE : douleur thoracique constrictive > 20 min, sueurs, dyspnée, instabilité hémodynamique"],
    },
    "Hepatitis B": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Infection hépatique par le virus de l'hépatite B pouvant évoluer vers la chronicité, la cirrhose ou le CHC.",
        "recommended_exams": ["AgHBs, Ac anti-HBc, Ac anti-HBs", "Charge virale ADN-VHB", "Transaminases et élastométrie (FibroScan)"],
        "red_flags": ["TP < 50% et encéphalopathie (hépatite fulminante)"],
    },
    "Hepatitis C": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Hépatite virale C souvent asymptomatique au début, fréquemment chronique mais curable par antiviraux directs.",
        "recommended_exams": ["Sérologie Ac anti-VHC", "ARN-VHC quantitatif", "Bilan hépatique et évaluation de fibrose"],
        "red_flags": ["Signes de cirrhose décompensée (ascite, ictère, hémorragie)"],
    },
    "Hepatitis D": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Co-infection ou surinfection par le virus Delta nécessitant obligatoirement la présence du VHB.",
        "recommended_exams": ["Sérologie Ac anti-VHD et ARN-VHD chez patient AgHBs+", "Bilan hépatique complet"],
        "red_flags": ["Aggravation rapide vers insuffisance hépatique aiguë"],
    },
    "Hepatitis E": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Hépatite virale aiguë à transmission oro-fécale (eau/aliments), habituellement spontanément résolutive.",
        "recommended_exams": ["Sérologie IgM anti-VHE / PCR ARN-VHE", "Transaminases, bilirubine, TP"],
        "red_flags": ["Femme enceinte (risque fulminant)", "Patient immunodéprimé ou cirrhotique"],
    },
    "Hypertension": {
        "specialty": "Cardiologie",
        "summary": "Élévation chronique de la pression artérielle systolique/diastolique augmentant le risque cardiovasculaire.",
        "recommended_exams": ["Automesure tensionnelle / MAPA", "ECG, créatinine, kaliémie, bilan lipidique", "Bandelette urinaire"],
        "red_flags": ["PA ≥ 180/120 mmHg avec souffrance viscérale (OAP, AVC, dissection aortique)"],
    },
    "Hyperthyroidism": {
        "specialty": "Endocrinologie",
        "summary": "Hypersécrétion d'hormones thyroïdiennes accélérant le métabolisme (tachycardie, amaigrissement, tremblements).",
        "recommended_exams": ["TSH ultrasensible (effondrée), T4L, T3L", "Anticorps anti-RTSH (TRAK)", "Échographie thyroïdienne"],
        "red_flags": ["Crise aiguë thyrotoxique (fièvre élevée, tachycardie majeure, agitation)"],
    },
    "Hypoglycemia": {
        "specialty": "Endocrinologie / Urgences",
        "summary": "Baisse pathologique de la glycémie (< 0,70 g/L) causant signes neuroglucopéniques et adrénergiques.",
        "recommended_exams": ["Glycémie capillaire et veineuse immédiate", "Bilan étiologique (traitement diabétique, insulinémie, peptide C)"],
        "red_flags": ["Troubles de conscience, convulsions ou coma (resucrage IV urgent)"],
    },
    "Hypothyroidism": {
        "specialty": "Endocrinologie",
        "summary": "Déficit en hormones thyroïdiennes ralentissant le métabolisme (asthénie, prise de poids, frilosité).",
        "recommended_exams": ["TSH (élevée), T4L", "Anticorps anti-TPO", "Bilan lipidique"],
        "red_flags": ["Coma myxœdémateux (hypothermie, bradycardie sévère, hypoventilation)"],
    },
    "Impetigo": {
        "specialty": "Dermatologie / Pédiatrie",
        "summary": "Infection bactérienne cutanée superficielle très contagieuse (Staphylococcus aureus ou Streptococcus pyogenes) à croûtes mélicériques.",
        "recommended_exams": ["Diagnostic clinique", "Prélèvement bactériologique si récidive ou échec thérapeutique"],
        "red_flags": ["Fièvre élevée et extension rapide (ecthyma, cellulite)", "Oligurie / hématurie post-streptococcique"],
    },
    "Jaundice": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Coloration jaune cutanéo-muqueuse due à une hyperbilirubinémie (pré-hépatique, hépatique ou cholestatique).",
        "recommended_exams": ["Bilirubine totale et conjuguée, ASAT/ALAT, PAL/GGT, TP", "Échographie hépato-biliaire", "NFS + réticulocytes"],
        "red_flags": ["Fièvre + frissons (angiocholite)", "Troubles de conscience ou hémorragie (insuffisance hépatocellulaire)"],
    },
    "Malaria": {
        "specialty": "Infectiologie",
        "summary": "Parasitose due à Plasmodium transmise par l'anophèle (accès fébriles avec frissons et sueurs).",
        "recommended_exams": ["Frottis sanguin et goutte épaisse en urgence", "Test de diagnostic rapide (TDR)", "NFS, plaquettes, glycémie"],
        "red_flags": ["Neuropaludisme (troubles de conscience)", "Détresse respiratoire", "Anémie sévère ou ictère (P. falciparum)"],
    },
    "Migraine": {
        "specialty": "Neurologie",
        "summary": "Céphalée primaire récurrente souvent unilatérale et pulsatile avec nausées et photophobie/phonophobie.",
        "recommended_exams": ["Diagnostic clinique (critères ICHD-3)", "Imagerie cérébrale uniquement si céphalée atypique ou drapeaux rouges"],
        "red_flags": ["Céphalée en coup de tonnerre", "Fièvre + raideur méningée", "Déficit neurologique persistant"],
    },
    "Osteoarthristis": {
        "specialty": "Rhumatologie",
        "summary": "Arthropathie dégénérative mécanique caractérisée par la dégradation du cartilage (douleur à l'effort, raideur).",
        "recommended_exams": ["Radiographies standard de l'articulation en charge"],
        "red_flags": ["Épanchement chaud fébrile (écarter arthrite septique)"],
    },
    "Paralysis (brain hemorrhage)": {
        "specialty": "Neurologie (Urgences / UNV)",
        "summary": "Accident vasculaire cérébral hémorragique provoquant un déficit moteur brutal et des troubles neurologiques.",
        "recommended_exams": ["Scanner cérébral sans injection EN EXTRÊME URGENCE", "Bilan d'hémostase (TP, TCA, plaquettes)", "Contrôle tensionnel"],
        "red_flags": ["URGENCE VITALE ABSOLUE : hémiplégie brutale, troubles du langage, troubles de conscience -> appel 15/SAMU"],
    },
    "Peptic ulcer diseae": {
        "specialty": "Gastro-entérologie",
        "summary": "Lésion ulcéreuse de la muqueuse gastrique ou duodénale liée à Helicobacter pylori ou aux AINS.",
        "recommended_exams": ["Endoscopie digestive haute (FOGD) avec biopsies", "Recherche de H. pylori", "NFS"],
        "red_flags": ["Hématémèse / méléna", "Douleur en coup de poignard avec défense abdominale (perforation)"],
    },
    "Pneumonia": {
        "specialty": "Pneumologie / Urgences",
        "summary": "Infection aiguë du parenchyme pulmonaire (bactérienne ou virale) associant fièvre, toux, dyspnée et douleur thoracique.",
        "recommended_exams": ["Radiographie thoracique (F/P)", "CRP, NFS, procalcitonine", "SpO2 / gazométrie, hémocultures si grave"],
        "red_flags": ["SpO2 < 92%, FR > 30/min", "Hypotension artérielle", "Confusion (score CRB-65 ≥ 2)"],
    },
    "Psoriasis": {
        "specialty": "Dermatologie",
        "summary": "Dermatose inflammatoire chronique érythémato-squameuse affectant souvent coudes, genoux, cuir chevelu et ongles.",
        "recommended_exams": ["Diagnostic clinique", "Recherche de rhumatisme psoriasique associé"],
        "red_flags": ["Érythrodermie psoriasique (> 90% surface corporelle)", "Psoriasis pustuleux généralisé fébrile"],
    },
    "Tuberculosis": {
        "specialty": "Pneumologie / Infectiologie",
        "summary": "Infection bactérienne chronique à Mycobacterium tuberculosis touchant principalement les poumons.",
        "recommended_exams": ["Radiographie thoracique", "Examen direct + culture crachats (BK) + GeneXpert MTB/RIF", "Isolement respiratoire si bacillifère"],
        "red_flags": ["Hémoptysie abondante", "Détresse respiratoire", "Signes méningés (méningite tuberculeuse)"],
    },
    "Typhoid": {
        "specialty": "Infectiologie",
        "summary": "Infection systémique à Salmonella Typhi caractérisée par une fièvre en plateau, troubles digestifs et asthénie.",
        "recommended_exams": ["Hémocultures (référence en semaine 1)", "Coproculture", "NFS (leucopénie relative), CRP"],
        "red_flags": ["Perforation intestinale", "Hémorragie digestive", "Tuphos sévère / choc septique"],
    },
    "Urinary tract infection": {
        "specialty": "Urologie / Médecine générale",
        "summary": "Infection bactérienne des voies urinaires (cystite ou pyélonéphrite) avec brûlures mictionnelles et pollakiurie.",
        "recommended_exams": ["Bandelette urinaire", "ECBU avec antibiogramme", "Échographie rénale si fièvre ou récidive"],
        "red_flags": ["Fièvre + douleur lombaire (pyélonéphrite)", "Frissons / hypotension (sepsis urinaire)", "Rétention aiguë d'urine"],
    },
    "Varicose veins": {
        "specialty": "Médecine vasculaire",
        "summary": "Insuffisance veineuse superficielle chronique des membres inférieurs avec dilatation veineuse et œdème.",
        "recommended_exams": ["Écho-Doppler veineux des membres inférieurs"],
        "red_flags": ["Douleur brutale et œdème unilatéral du mollet (thrombose veineuse profonde)", "Rupture variqueuse hémorragique"],
    },
    "hepatitis A": {
        "specialty": "Hépato-gastro-entérologie",
        "summary": "Hépatite virale aiguë A à transmission oro-fécale, généralement bénigne sans évolution chronique.",
        "recommended_exams": ["Sérologie IgM anti-VHA", "Transaminases, bilirubine, TP"],
        "red_flags": ["Chute du TP < 50% (forme fulminante exceptionnelle)"],
    },
}


class _RagKnowledgeIndex:
    """TF-IDF cosine index over the 41-disease CLINICAL_KB."""

    def __init__(self):
        self.keys = list(CLINICAL_KB.keys())
        self.docs = [
            " ".join([
                k,
                CLINICAL_KB[k]["specialty"],
                CLINICAL_KB[k]["summary"],
                " ".join(CLINICAL_KB[k]["recommended_exams"]),
                " ".join(CLINICAL_KB[k]["red_flags"]),
            ])
            for k in self.keys
        ]
        self.vectorizer = TfidfVectorizer(ngram_range=(1, 2), lowercase=True)
        self.matrix = self.vectorizer.fit_transform(self.docs)

    def retrieve(self, query: str, top_k: int = 3) -> List[Dict[str, Any]]:
        if not query.strip():
            return []
        q_vec = self.vectorizer.transform([query])
        sims = cosine_similarity(q_vec, self.matrix)[0]
        top_idxs = np.argsort(sims)[::-1][:top_k]
        results = []
        for idx in top_idxs:
            disease = self.keys[int(idx)]
            entry = CLINICAL_KB[disease]
            results.append({
                "disease": disease,
                "score": round(float(sims[int(idx)]), 3),
                "specialty": entry["specialty"],
                "summary": entry["summary"],
                "recommended_exams": entry["recommended_exams"],
                "red_flags": entry["red_flags"],
            })
        return results


_rag_index: Optional[_RagKnowledgeIndex] = None


def get_rag_index() -> _RagKnowledgeIndex:
    global _rag_index
    if _rag_index is None:
        _rag_index = _RagKnowledgeIndex()
    return _rag_index


def get_disease_rag_context(disease: str, symptoms: Optional[List[str]] = None) -> Optional[Dict[str, Any]]:
    """Direct lookup in CLINICAL_KB with semantic TF-IDF fallback."""
    if disease in CLINICAL_KB:
        entry = CLINICAL_KB[disease]
        return {
            "disease": disease,
            "score": 1.0,
            "specialty": entry["specialty"],
            "summary": entry["summary"],
            "recommended_exams": entry["recommended_exams"],
            "red_flags": entry["red_flags"],
        }
    query = f"{disease} {' '.join(symptoms or [])}".strip()
    hits = get_rag_index().retrieve(query, top_k=1)
    return hits[0] if hits and hits[0]["score"] > 0.05 else None


# ─── XAI Local Attribution for RandomForest ───────────────────────────────────

def explain_rf_prediction(
    ml_model: Any,
    symptom_cols: List[str],
    input_vec: np.ndarray,
    top_class_idx: int,
    base_proba: float,
    format_symptom_fn,
) -> List[Dict[str, Any]]:
    """
    Compute live leave-one-out counterfactual attribution for active symptoms:
    delta = P(top_class | x) - P(top_class | x without symptom_i)
    Positive delta means the symptom increased confidence in the predicted disease.
    """
    active_indices = [int(i) for i in np.where(input_vec == 1)[0]]
    if not active_indices or ml_model is None:
        return []

    importances = getattr(ml_model, "feature_importances_", None)

    # Batch counterfactual vectors into a single predict_proba call for speed
    cf_batch = np.repeat(input_vec.reshape(1, -1), len(active_indices), axis=0)
    for row_i, sym_idx in enumerate(active_indices):
        cf_batch[row_i, sym_idx] = 0

    if hasattr(ml_model, "feature_names_in_"):
        import pandas as pd

        cf_input = pd.DataFrame(cf_batch, columns=symptom_cols)
    else:
        cf_input = cf_batch
    cf_probas = ml_model.predict_proba(cf_input)[:, top_class_idx]

    explanations: List[Dict[str, Any]] = []
    for row_i, sym_idx in enumerate(active_indices):
        sym_key = symptom_cols[sym_idx]
        delta_pct = round((float(base_proba) - float(cf_probas[row_i])) * 100.0, 1)
        global_imp = round(float(importances[sym_idx]) * 100.0, 2) if importances is not None else 0.0
        impact = "favorable" if delta_pct > 0.5 else "neutre" if delta_pct >= -0.5 else "atypique"
        explanations.append({
            "symptom": sym_key,
            "label": format_symptom_fn(sym_key),
            "delta_confidence": delta_pct,
            "global_importance": global_imp,
            "impact": impact,
        })

    explanations.sort(key=lambda item: (item["delta_confidence"], item["global_importance"]), reverse=True)
    return explanations


# ─── LLM Gateway (Ollama -> Gemini -> Grounded RAG Fallback) ───────────────────

SYSTEM_PROMPT_FR = (
    "Tu es un assistant médical clinique expert intégré dans SinaDiag, "
    "une plateforme d'aide au diagnostic médical destinée aux médecins. "
    "Réponds en français, de manière concise, structurée et professionnelle. "
    "Ne pose jamais de diagnostic définitif. "
    "Rappelle que tes réponses constituent une aide à la décision clinique."
)


async def _call_ollama(prompt: str) -> str:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    ollama_model = os.getenv("OLLAMA_MODEL", "mistral")
    payload = {
        "model": ollama_model,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT_FR},
            {"role": "user", "content": prompt},
        ],
        "stream": False,
        "options": {"temperature": 0.25, "num_predict": 240},
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(f"{ollama_url}/api/chat", json=payload)
        resp.raise_for_status()
        return resp.json()["message"]["content"].strip()


async def _call_gemini(prompt: str) -> str:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise ValueError("GEMINI_API_KEY not configured")
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = {
        "contents": [{"parts": [{"text": f"{SYSTEM_PROMPT_FR}\n\nMédecin : {prompt}"}]}],
        "generationConfig": {"temperature": 0.25, "maxOutputTokens": 300},
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        resp = await client.post(url, headers={"x-goog-api-key": api_key}, json=payload)
        resp.raise_for_status()
        return resp.json()["candidates"][0]["content"]["parts"][0]["text"].strip()


async def check_ollama_available() -> bool:
    ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=1.5) as client:
            r = await client.get(f"{ollama_url}/api/tags")
            return r.status_code == 200
    except Exception:
        return False


def _build_rag_grounded_reply(
    message: str,
    context: str,
    extra: Dict[str, Any],
    rag_hits: List[Dict[str, Any]],
) -> str:
    """Produce a grounded, honest clinical summary solely from retrieved KB records (zero hallucination)."""
    top_diag = extra.get("top_diagnosis")
    kb_entry = get_disease_rag_context(top_diag, extra.get("symptoms")) if top_diag else None
    if kb_entry is None and rag_hits:
        kb_entry = rag_hits[0]

    if kb_entry:
        exams = "; ".join(kb_entry["recommended_exams"])
        flags = "; ".join(kb_entry["red_flags"])
        return (
            f"Référence clinique RAG — **{kb_entry['disease']}** ({kb_entry['specialty']}) :\n"
            f"{kb_entry['summary']}\n\n"
            f"• Examens complémentaires à envisager : {exams}.\n"
            f"• Drapeaux rouges : {flags}.\n"
            f"(Synthèse extraite de la base clinique SinaDiag — aucun LLM externe actif.)"
        )

    return (
        "Aucun symptôme du référentiel n'a été détecté dans cette requête et aucun serveur LLM "
        "(Ollama / Gemini) n'est actif. Décrivez les symptômes du patient en français ou en anglais "
        "pour lancer l'extraction NLP + prédiction Random Forest + base clinique RAG."
    )


async def generate_llm_or_rag_reply(
    message: str,
    context: str = "general",
    extra: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Generate clinical response using RAG context + Ollama -> Gemini -> Grounded RAG fallback.
    """
    extra = extra or {}
    query_for_rag = (
        f"{extra.get('top_diagnosis', '')} {' '.join(extra.get('symptoms', []))} {message}"
    ).strip()
    rag_hits = get_rag_index().retrieve(query_for_rag, top_k=2)
    relevant_hits = [h for h in rag_hits if h["score"] >= 0.08]

    rag_snippet = ""
    if relevant_hits:
        top_hit = relevant_hits[0]
        rag_snippet = (
            f"\nContexte médical RAG ({top_hit['disease']} - {top_hit['specialty']}): "
            f"{top_hit['summary']} | Examens: {', '.join(top_hit['recommended_exams'])} | "
            f"Drapeaux rouges: {', '.join(top_hit['red_flags'])}."
        )

    if context == "diagnosis_commentary" and extra.get("top_diagnosis"):
        prompt = (
            f"Symptômes observés : {', '.join(extra.get('symptoms', []))}. "
            f"Hypothèse principale du modèle ML : {extra['top_diagnosis']}.{rag_snippet}\n"
            f"Rédige un commentaire clinique bref (3-4 phrases) : conduite à tenir, examens recommandés et drapeaux rouges."
        )
    else:
        prompt = f"{message}{rag_snippet}"

    try:
        reply = await _call_ollama(prompt)
        return {"reply": reply, "provider": "ollama", "rag_references": relevant_hits}
    except Exception as exc:
        logger.debug("Ollama skipped: %s", exc)

    try:
        reply = await _call_gemini(prompt)
        return {"reply": reply, "provider": "gemini", "rag_references": relevant_hits}
    except Exception as exc:
        logger.debug("Gemini skipped: %s", exc)

    reply = _build_rag_grounded_reply(message, context, extra, relevant_hits)
    return {"reply": reply, "provider": "rag_clinical_kb", "rag_references": relevant_hits}
