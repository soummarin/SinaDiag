import { useState } from "react";
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  Heart,
  Loader2,
  Microscope,
  Sparkles,
  Stethoscope,
  User,
  Wind,
  Activity,
  Zap,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Symptom {
  id: string;
  label: string;
  apiKey: string;
}

interface BodySystem {
  id: string;
  label: string;
  icon: React.ElementType;
  color: string;
  symptoms: Symptom[];
}

interface DiagnosisPrediction {
  disease: string;
  confidence: number;
  icd10: string;
}

// ─── Data ─────────────────────────────────────────────────────────────────────
const bodySystems: BodySystem[] = [
  {
    id: "digestif",
    label: "Appareil Digestif",
    icon: Activity,
    color: "text-amber-600",
    symptoms: [
      { id: "d1", label: "Douleur abdominale", apiKey: "abdominal_pain" },
      { id: "d2", label: "Nausées / Vomissements", apiKey: "nausea" },
      { id: "d3", label: "Diarrhée", apiKey: "diarrhea" },
      { id: "d4", label: "Constipation", apiKey: "constipation" },
      { id: "d5", label: "Ballonnements", apiKey: "bloating" },
      { id: "d6", label: "Hémorragie digestive", apiKey: "gi_bleeding" },
    ],
  },
  {
    id: "respiratoire",
    label: "Appareil Respiratoire",
    icon: Wind,
    color: "text-sky-600",
    symptoms: [
      { id: "r1", label: "Toux sèche", apiKey: "dry_cough" },
      { id: "r2", label: "Toux productive", apiKey: "productive_cough" },
      { id: "r3", label: "Dyspnée (essoufflement)", apiKey: "dyspnea" },
      { id: "r4", label: "Douleur thoracique", apiKey: "chest_pain" },
      { id: "r5", label: "Sibilances (sifflement)", apiKey: "wheezing" },
      { id: "r6", label: "Hémoptysie", apiKey: "hemoptysis" },
    ],
  },
  {
    id: "cardiovasculaire",
    label: "Appareil Cardiovasculaire",
    icon: Heart,
    color: "text-rose-600",
    symptoms: [
      { id: "c1", label: "Palpitations", apiKey: "palpitations" },
      { id: "c2", label: "Douleur angineuse", apiKey: "angina" },
      { id: "c3", label: "Œdème des membres", apiKey: "edema" },
      { id: "c4", label: "Syncope / Lipothymie", apiKey: "syncope" },
      { id: "c5", label: "HTA connue", apiKey: "hypertension" },
    ],
  },
  {
    id: "neurologique",
    label: "Système Nerveux",
    icon: Brain,
    color: "text-purple-600",
    symptoms: [
      { id: "n1", label: "Céphalées", apiKey: "headache" },
      { id: "n2", label: "Vertiges", apiKey: "dizziness" },
      { id: "n3", label: "Troubles de la vision", apiKey: "vision_problems" },
      { id: "n4", label: "Paresthésies", apiKey: "paresthesia" },
      { id: "n5", label: "Confusion / Désorientation", apiKey: "confusion" },
    ],
  },
  {
    id: "generaux",
    label: "Signes Généraux",
    icon: Stethoscope,
    color: "text-medical-600",
    symptoms: [
      { id: "g1", label: "Fièvre (>38.5°C)", apiKey: "fever" },
      { id: "g2", label: "Frissons", apiKey: "chills" },
      { id: "g3", label: "Asthénie marquée", apiKey: "fatigue" },
      { id: "g4", label: "Anorexie / Perte de poids", apiKey: "weight_loss" },
      { id: "g5", label: "Sueurs nocturnes", apiKey: "night_sweats" },
    ],
  },
];

// ─── Toggle Switch Component ───────────────────────────────────────────────
function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center justify-between w-full cursor-pointer group py-2 px-3 rounded-lg hover:bg-slate-50 dark:bg-slate-800/50 transition-colors">
      <span className={`text-sm font-medium transition-colors ${checked ? "text-slate-800 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"}`}>
        {label}
      </span>
      <div className="relative ml-4 flex-shrink-0">
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
        <div
          className={`w-11 h-6 rounded-full transition-all duration-300 ${
            checked ? "bg-medical-600" : "bg-slate-200"
          }`}
        />
        <div
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white dark:bg-slate-900 rounded-full shadow-sm transition-transform duration-300 ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </div>
    </label>
  );
}

// ─── Confidence Bar ─────────────────────────────────────────────────────────
function ConfidenceBar({
  label,
  confidence,
  icd10,
  rank,
}: {
  label: string;
  confidence: number;
  icd10: string;
  rank: number;
}) {
  const rankColors = [
    { bar: "bg-medical-600", text: "text-medical-700", badge: "bg-medical-100 text-medical-700" },
    { bar: "bg-sky-500", text: "text-sky-700", badge: "bg-sky-100 text-sky-700" },
    { bar: "bg-violet-500", text: "text-violet-700", badge: "bg-violet-100 text-violet-700" },
  ];
  const c = rankColors[rank] ?? rankColors[2];

  return (
    <div className="space-y-1.5 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold w-5 h-5 rounded-full ${c.badge} flex items-center justify-center`}>
            {rank + 1}
          </span>
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-mono text-slate-500 dark:text-slate-400">
            {icd10}
          </Badge>
          <span className={`text-sm font-bold ${c.text}`}>{confidence}%</span>
        </div>
      </div>
      <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${c.bar} transition-all duration-1000 ease-out`}
          style={{ width: `${confidence}%` }}
        />
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function Consultation() {
  const [selectedSymptoms, setSelectedSymptoms] = useState<Record<string, boolean>>({});
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [predictions, setPredictions] = useState<DiagnosisPrediction[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const toggleSymptom = (apiKey: string, value: boolean) => {
    setSelectedSymptoms((prev) => ({ ...prev, [apiKey]: value }));
  };

  const activeSymptomCount = Object.values(selectedSymptoms).filter(Boolean).length;

  const analyzeSymptoms = async () => {
    setIsAnalyzing(true);
    setError(null);
    setPredictions(null);

    // Build the payload – include all known symptoms keys, defaulting to false
    const payload: Record<string, boolean> = {};
    bodySystems.forEach((sys) =>
      sys.symptoms.forEach((s) => {
        payload[s.apiKey] = selectedSymptoms[s.apiKey] ?? false;
      })
    );

    try {
      const res = await fetch("http://localhost:8000/api/predict-diagnosis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Erreur serveur: ${res.status}`);
      const data = await res.json();
      setPredictions(data.predictions);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Erreur inconnue";
      setError(`Impossible de contacter le serveur SinaDiag AI.\n${errorMessage}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex gap-6 h-full min-h-screen">
      {/* ── Left: Clinical Form ─────────────────────────────────────────── */}
      <div className="flex-1 space-y-6 min-w-0">
        {/* Patient Summary Header */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-medical-500 via-medical-600 to-sky-500" />
          <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-medical-500 to-sky-600 flex items-center justify-center shadow-md flex-shrink-0">
                <User className="w-7 h-7 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">Ahmed Benali</h2>
                  <Badge className="bg-medical-100 text-medical-700 hover:bg-medical-100">
                    Actif
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">Âge:</span> 47 ans
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">Né le:</span> 15/03/1977
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">Dossier:</span> #DL-2024-00342
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-0.5">
                  Allergies Connues
                </p>
                <div className="flex flex-wrap gap-1">
                  {["Pénicilline", "AINS", "Aspirine"].map((a) => (
                    <Badge
                      key={a}
                      className="bg-amber-100 text-amber-800 hover:bg-amber-100 text-xs"
                    >
                      {a}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Clinical Form */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <div className="p-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-medical-100 flex items-center justify-center">
                  <Microscope className="w-5 h-5 text-medical-700" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">Bilan Clinique par Systèmes</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Cochez tous les symptômes présents</p>
                </div>
              </div>
              {activeSymptomCount > 0 && (
                <Badge className="bg-medical-600 text-white hover:bg-medical-700">
                  {activeSymptomCount} symptôme{activeSymptomCount > 1 ? "s" : ""} sélectionné{activeSymptomCount > 1 ? "s" : ""}
                </Badge>
              )}
            </div>
          </div>

          <div className="p-5">
            <Accordion type="multiple" className="space-y-3">
              {bodySystems.map((system) => {
                const SystemIcon = system.icon;
                const activeCount = system.symptoms.filter(
                  (s) => selectedSymptoms[s.apiKey]
                ).length;
                return (
                  <AccordionItem
                    key={system.id}
                    value={system.id}
                    className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden data-[state=open]:border-medical-200 data-[state=open]:shadow-sm transition-all"
                  >
                    <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-slate-50 dark:bg-slate-800/50 [&[data-state=open]]:bg-medical-50 [&>svg]:hidden group">
                      <div className="flex items-center gap-3 w-full">
                        <div className={`w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 group-data-[state=open]:bg-white dark:bg-slate-900 flex items-center justify-center flex-shrink-0`}>
                          <SystemIcon className={`w-4 h-4 ${system.color}`} />
                        </div>
                        <span className="font-semibold text-slate-700 dark:text-slate-200 text-sm text-left flex-1">
                          {system.label}
                        </span>
                        {activeCount > 0 && (
                          <Badge className="bg-medical-600 text-white text-xs mr-2">
                            {activeCount}
                          </Badge>
                        )}
                        <ChevronDown className="w-4 h-4 text-slate-400 group-data-[state=open]:rotate-180 transition-transform flex-shrink-0" />
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-4 pb-3 pt-1">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                        {system.symptoms.map((symptom) => (
                          <ToggleSwitch
                            key={symptom.id}
                            label={symptom.label}
                            checked={!!selectedSymptoms[symptom.apiKey]}
                            onChange={(v) => toggleSymptom(symptom.apiKey, v)}
                          />
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </div>
        </div>
      </div>

      {/* ── Right: AI Assistant Panel ────────────────────────────────────── */}
      <div className="w-80 flex-shrink-0 space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden sticky top-6">
          {/* Header */}
          <div className="bg-gradient-to-br from-medical-600 to-sky-600 p-5">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <h3 className="text-base font-bold text-white">SinaDiag AI Insights</h3>
            </div>
            <p className="text-xs text-blue-100 ml-12">
              Analyse par Random Forest · Modèle v2.1
            </p>
          </div>

          <div className="p-5 space-y-5">
            {/* Symptom Summary */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Symptômes actifs</span>
              <span className="text-2xl font-bold text-medical-700">{activeSymptomCount}</span>
            </div>

            {/* Disclaimer */}
            <div className="flex gap-2 bg-amber-50 border border-amber-100 rounded-xl p-3">
              <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-700 leading-relaxed">
                Les résultats IA sont une aide à la décision. Le diagnostic final reste sous la responsabilité du médecin.
              </p>
            </div>

            {/* Analyze Button */}
            <Button
              onClick={analyzeSymptoms}
              disabled={isAnalyzing || activeSymptomCount === 0}
              className="w-full bg-medical-600 hover:bg-medical-700 text-white font-semibold h-11 rounded-xl shadow-md hover:shadow-lg transition-all"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyse en cours…
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 mr-2" />
                  Analyser les Symptômes
                </>
              )}
            </Button>

            <Separator />

            {/* ── States ── */}

            {/* Idle */}
            {!isAnalyzing && !predictions && !error && (
              <div className="text-center py-6 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
                  <Brain className="w-7 h-7 text-slate-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">En attente d'analyse</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Sélectionnez des symptômes puis lancez l'analyse
                  </p>
                </div>
              </div>
            )}

            {/* Loading */}
            {isAnalyzing && (
              <div className="text-center py-6 space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-medical-50 flex items-center justify-center mx-auto">
                  <Loader2 className="w-7 h-7 text-medical-600 animate-spin" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Modèle IA en cours…</p>
                  <p className="text-xs text-slate-400 mt-0.5">Random Forest Processing</p>
                </div>
                <div className="space-y-2">
                  {["Extraction des features", "Inférence RF", "Classement"].map((step, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="w-1.5 h-1.5 rounded-full bg-medical-400 animate-pulse" style={{ animationDelay: `${i * 0.3}s` }} />
                      {step}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Error */}
            {error && !isAnalyzing && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  <p className="text-sm font-semibold text-red-700">Erreur de connexion</p>
                </div>
                <p className="text-xs text-red-600 leading-relaxed whitespace-pre-wrap">{error}</p>
              </div>
            )}

            {/* Results */}
            {predictions && !isAnalyzing && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-medical-500 animate-pulse" />
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-widest">
                    Top 3 Diagnostics
                  </p>
                </div>
                {predictions.map((pred, i) => (
                  <ConfidenceBar
                    key={pred.icd10}
                    label={pred.disease}
                    confidence={pred.confidence}
                    icd10={pred.icd10}
                    rank={i}
                  />
                ))}
                <p className="text-center text-xs text-slate-400 pt-2">
                  Consulter les guidelines cliniques avant de conclure
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
