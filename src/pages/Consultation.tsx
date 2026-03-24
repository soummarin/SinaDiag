import { useState, useEffect, useMemo } from "react";
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  Loader2,
  Sparkles,
  Stethoscope,
  User,
  Activity,
  Zap,
  Search,
  CheckCircle2,
  RefreshCw,
  TrendingUp,
  Shield,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────
interface SymptomItem {
  key: string;
  label: string;
}

interface PredictionResult {
  disease: string;
  confidence: number;
  rank: number;
}

interface PredictResponse {
  predictions: PredictionResult[];
  model_version: string;
  active_symptoms: number;
  disclaimer: string;
}

// ─── Symptom Category Grouping (heuristic based on keywords) ─────────────────
function categorizeSymptom(key: string): string {
  if (/skin|itch|rash|erupt|blister|peel|sore|bruising|yellowish|nails|silver|dent|spot|scurr|blackhead|pimple|inflam/.test(key)) return "Peau & Dermatologie";
  if (/fever|chill|sweat|fatigue|malaise|weight|appetite|lethargy|restless|anxiety|dehydr/.test(key)) return "Signes Généraux";
  if (/cough|breath|phlegm|sinus|runny|congestion|throat|chest|wheez|hemopt|sputum|blood_in_sp/.test(key)) return "Appareil Respiratoire";
  if (/heart|palpitat|fast_heart|veins|walk|edema|syncope|hyperten|swollen_blood/.test(key)) return "Cardiovasculaire";
  if (/stomach|abdomin|nausea|vomit|diarr|constip|bloat|indigest|gastric|bowel|anal|stool|bleed|distention/.test(key)) return "Appareil Digestif";
  if (/head|dizzy|vision|blurred|smell|balance|slur|confus|altered|sensorium|paralysis|weakness_of_one/.test(key)) return "Neurologie";
  if (/joint|muscle|knee|hip|neck|stiff|move|spinning|unstead|back_pain|limb|cramp/.test(key)) return "Muscles & Articulations";
  if (/urine|bladder|burning_mic|continu|passage_of_gas|polyuria|internal_itch/.test(key)) return "Appareil Urinaire";
  if (/eye|vision|watering|yellow.*eye|redness_of_eye/.test(key)) return "Ophtalmologie";
  if (/liver|jaundice|dark_urine|acute_liver|fluid_over|swelling_of_stomach|lymph/.test(key)) return "Foie & Métabolisme";
  if (/sugar|hunger|thyroid|brittle|obesity/.test(key)) return "Endocrinologie";
  if (/family|history|receiving|alcohol|extra_marital/.test(key)) return "Antécédents";
  if (/depression|irritability|mood|anxiety|concentration/.test(key)) return "Santé Mentale";
  return "Autres";
}

const CATEGORY_ORDER = [
  "Signes Généraux",
  "Appareil Respiratoire",
  "Appareil Digestif",
  "Cardiovasculaire",
  "Neurologie",
  "Muscles & Articulations",
  "Peau & Dermatologie",
  "Appareil Urinaire",
  "Ophtalmologie",
  "Foie & Métabolisme",
  "Endocrinologie",
  "Santé Mentale",
  "Antécédents",
  "Autres",
];

// ─── Toggle Switch ─────────────────────────────────────────────────────────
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
    <label className="flex items-center justify-between w-full cursor-pointer group py-2 px-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
      <span
        className={`text-sm font-medium transition-colors ${
          checked ? "text-slate-800 dark:text-slate-100" : "text-slate-500 dark:text-slate-400"
        }`}
      >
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
            checked ? "bg-medical-600" : "bg-slate-200 dark:bg-slate-700"
          }`}
        />
        <div
          className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-300 ${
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
  rank,
}: {
  label: string;
  confidence: number;
  rank: number;
}) {
  const palette = [
    { bar: "bg-medical-600", text: "text-medical-700", badge: "bg-medical-100 text-medical-700" },
    { bar: "bg-sky-500",     text: "text-sky-700",     badge: "bg-sky-100 text-sky-700"         },
    { bar: "bg-violet-500",  text: "text-violet-700",  badge: "bg-violet-100 text-violet-700"   },
    { bar: "bg-emerald-500", text: "text-emerald-700", badge: "bg-emerald-100 text-emerald-700" },
    { bar: "bg-orange-500",  text: "text-orange-700",  badge: "bg-orange-100 text-orange-700"   },
  ];
  const c = palette[rank] ?? palette[palette.length - 1];

  return (
    <div className="space-y-1.5 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-sm transition-shadow">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`text-xs font-bold w-5 h-5 rounded-full ${c.badge} flex items-center justify-center`}>
            {rank + 1}
          </span>
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-tight">{label}</span>
        </div>
        <span className={`text-sm font-bold ${c.text} ml-2 flex-shrink-0`}>{confidence}%</span>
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
  // Symptoms state
  const [allSymptoms, setAllSymptoms] = useState<SymptomItem[]>([]);
  const [isLoadingSymptoms, setIsLoadingSymptoms] = useState(true);
  const [symptomsError, setSymptomsError] = useState<string | null>(null);

  // Selection & search
  const [selectedSymptoms, setSelectedSymptoms] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");

  // Prediction state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);
  const [predError, setPredError] = useState<string | null>(null);

  // ── Load symptoms from API on mount ────────────────────────────────────
  useEffect(() => {
    const fetchSymptoms = async () => {
      setIsLoadingSymptoms(true);
      setSymptomsError(null);
      try {
        const res = await fetch("http://localhost:8000/api/symptoms");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: SymptomItem[] = await res.json();
        setAllSymptoms(data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erreur inconnue";
        setSymptomsError(`Impossible de charger les symptômes: ${msg}`);
        toast.error("Connexion API échouée", { description: "Vérifiez que le serveur backend est démarré." });
      } finally {
        setIsLoadingSymptoms(false);
      }
    };
    fetchSymptoms();
  }, []);

  // ── Derived values ──────────────────────────────────────────────────────
  const activeCount = useMemo(
    () => Object.values(selectedSymptoms).filter(Boolean).length,
    [selectedSymptoms]
  );

  // Group symptoms by category
  const groupedSymptoms = useMemo(() => {
    const groups: Record<string, SymptomItem[]> = {};
    for (const s of allSymptoms) {
      const cat = categorizeSymptom(s.key);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(s);
    }
    // Return in preferred order
    const ordered: { category: string; symptoms: SymptomItem[] }[] = [];
    for (const cat of CATEGORY_ORDER) {
      if (groups[cat]) ordered.push({ category: cat, symptoms: groups[cat] });
    }
    // Any remaining categories
    for (const [cat, syms] of Object.entries(groups)) {
      if (!CATEGORY_ORDER.includes(cat)) ordered.push({ category: cat, symptoms: syms });
    }
    return ordered;
  }, [allSymptoms]);

  // Filter within each group by search query
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return groupedSymptoms;
    const q = searchQuery.toLowerCase();
    return groupedSymptoms
      .map((g) => ({
        ...g,
        symptoms: g.symptoms.filter((s) => s.label.toLowerCase().includes(q) || s.key.toLowerCase().includes(q)),
      }))
      .filter((g) => g.symptoms.length > 0);
  }, [groupedSymptoms, searchQuery]);

  const toggleSymptom = (key: string, value: boolean) => {
    setSelectedSymptoms((prev) => ({ ...prev, [key]: value }));
  };

  const clearAll = () => setSelectedSymptoms({});

  // ── Prediction ──────────────────────────────────────────────────────────
  const analyzeSymptoms = async () => {
    if (activeCount === 0) return;
    setIsAnalyzing(true);
    setPredError(null);
    setPrediction(null);

    const activeKeys = Object.entries(selectedSymptoms)
      .filter(([, v]) => v)
      .map(([k]) => k);

    try {
      const res = await fetch("http://localhost:8000/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ symptoms: activeKeys }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || `HTTP ${res.status}`);
      }
      const data: PredictResponse = await res.json();
      setPrediction(data);
      toast.success("Analyse complète !", { description: `${data.predictions.length} diagnostics générés.` });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      setPredError(msg);
      toast.error("Erreur de prédiction", { description: msg });
    } finally {
      setIsAnalyzing(false);
    }
  };

  // ─── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-0 animate-fade-in">
      {/* Page header */}
      <div className="flex items-center gap-4 mb-6">
        <SidebarTrigger />
        <div>
          <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Consultation IA</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">
            Sélectionnez les symptômes présents pour obtenir un diagnostic assisté par IA
          </p>
        </div>
        {!isLoadingSymptoms && allSymptoms.length > 0 && (
          <Badge variant="outline" className="ml-auto text-medical-600 border-medical-300">
            <Shield className="w-3 h-3 mr-1" />
            {allSymptoms.length} symptômes · {41} maladies
          </Badge>
        )}
      </div>

      <div className="flex gap-6 h-full min-h-[70vh]">
        {/* ── LEFT: Symptom Selector ───────────────────────────────────────────── */}
        <div className="flex-1 space-y-4 min-w-0">

          {/* Search & counter bar */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 flex flex-col sm:flex-row gap-3 items-center">
            <div className="relative flex-1 w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Rechercher un symptôme…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-10 rounded-xl border-slate-200 dark:border-slate-700"
              />
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {activeCount > 0 && (
                <>
                  <Badge className="bg-medical-600 text-white">
                    {activeCount} sélectionné{activeCount > 1 ? "s" : ""}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={clearAll} className="text-slate-500 hover:text-red-500">
                    <RefreshCw className="w-3.5 h-3.5 mr-1" /> Effacer
                  </Button>
                </>
              )}
            </div>
          </div>

          {/* Symptom accordion */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            <div className="h-1 w-full bg-gradient-to-r from-medical-500 via-sky-500 to-violet-500" />

            {/* Loading state */}
            {isLoadingSymptoms && (
              <div className="flex flex-col items-center justify-center py-20 gap-4 text-slate-400">
                <Loader2 className="w-10 h-10 animate-spin text-medical-500" />
                <p className="text-sm font-medium">Chargement des symptômes…</p>
                <p className="text-xs">Connexion au moteur IA</p>
              </div>
            )}

            {/* Error state */}
            {symptomsError && !isLoadingSymptoms && (
              <div className="p-8 flex flex-col items-center gap-4 text-center">
                <AlertTriangle className="w-10 h-10 text-amber-500" />
                <div>
                  <p className="font-semibold text-slate-700 dark:text-slate-200">Serveur injoignable</p>
                  <p className="text-sm text-slate-500 mt-1">{symptomsError}</p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => window.location.reload()}
                  className="mt-2"
                >
                  <RefreshCw className="w-4 h-4 mr-2" /> Réessayer
                </Button>
              </div>
            )}

            {/* Symptoms loaded */}
            {!isLoadingSymptoms && !symptomsError && (
              <div className="p-4">
                {filteredGroups.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <Search className="w-8 h-8 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">Aucun symptôme trouvé pour « {searchQuery} »</p>
                  </div>
                ) : (
                  <Accordion type="multiple" defaultValue={[filteredGroups[0]?.category]} className="space-y-2">
                    {filteredGroups.map(({ category, symptoms }) => {
                      const activeCat = symptoms.filter((s) => selectedSymptoms[s.key]).length;
                      return (
                        <AccordionItem
                          key={category}
                          value={category}
                          className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden data-[state=open]:border-medical-200 data-[state=open]:shadow-sm transition-all"
                        >
                          <AccordionTrigger className="px-4 py-3 hover:no-underline hover:bg-slate-50 dark:hover:bg-slate-800/50 [&[data-state=open]]:bg-medical-50/50 dark:[&[data-state=open]]:bg-slate-800 [&>svg]:hidden group">
                            <div className="flex items-center gap-3 w-full">
                              <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 group-data-[state=open]:bg-medical-100 flex items-center justify-center flex-shrink-0">
                                <Activity className="w-3.5 h-3.5 text-medical-600" />
                              </div>
                              <span className="font-semibold text-slate-700 dark:text-slate-200 text-sm text-left flex-1">
                                {category}
                              </span>
                              <span className="text-xs text-slate-400 mr-2">{symptoms.length} symptômes</span>
                              {activeCat > 0 && (
                                <Badge className="bg-medical-600 text-white text-xs mr-2">{activeCat}</Badge>
                              )}
                              <ChevronDown className="w-4 h-4 text-slate-400 group-data-[state=open]:rotate-180 transition-transform flex-shrink-0" />
                            </div>
                          </AccordionTrigger>
                          <AccordionContent className="px-4 pb-3 pt-1">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                              {symptoms.map((s) => (
                                <ToggleSwitch
                                  key={s.key}
                                  label={s.label}
                                  checked={!!selectedSymptoms[s.key]}
                                  onChange={(v) => toggleSymptom(s.key, v)}
                                />
                              ))}
                            </div>
                          </AccordionContent>
                        </AccordionItem>
                      );
                    })}
                  </Accordion>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: AI Panel ────────────────────────────────────────────────── */}
        <div className="w-80 flex-shrink-0">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden sticky top-6">
            {/* Panel header */}
            <div className="bg-gradient-to-br from-medical-600 to-sky-600 p-5">
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">SinaDiag AI</h3>
                  <p className="text-xs text-blue-100">Random Forest · 41 maladies · 132 symptômes</p>
                </div>
              </div>
            </div>

            <div className="p-4 space-y-4">
              {/* Active symptom counter */}
              <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Symptômes actifs</span>
                <span className="text-2xl font-bold text-medical-700">{activeCount}</span>
              </div>

              {/* Disclaimer */}
              <div className="flex gap-2 bg-amber-50 border border-amber-100 rounded-xl p-3">
                <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 leading-relaxed">
                  Outil d'aide à la décision. Le diagnostic final reste sous la responsabilité du médecin.
                </p>
              </div>

              {/* CTA Button */}
              <Button
                onClick={analyzeSymptoms}
                disabled={isAnalyzing || activeCount === 0 || isLoadingSymptoms}
                className="w-full bg-medical-600 hover:bg-medical-700 text-white font-semibold h-11 rounded-xl shadow-md hover:shadow-lg transition-all"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Analyse IA en cours…
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 mr-2" />
                    Analyser ({activeCount} symptôme{activeCount !== 1 ? "s" : ""})
                  </>
                )}
              </Button>

              <Separator />

              {/* ── Idle state ── */}
              {!isAnalyzing && !prediction && !predError && (
                <div className="text-center py-6 space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
                    <Brain className="w-7 h-7 text-slate-400" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">En attente d'analyse</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Sélectionnez au moins un symptôme
                    </p>
                  </div>
                </div>
              )}

              {/* ── Loading state ── */}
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
                    {["Vectorisation des symptômes", "Inférence Random Forest", "Classement des probabilités"].map(
                      (step, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <div
                            className="w-1.5 h-1.5 rounded-full bg-medical-400 animate-pulse"
                            style={{ animationDelay: `${i * 0.3}s` }}
                          />
                          {step}
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* ── Error state ── */}
              {predError && !isAnalyzing && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" />
                    <p className="text-sm font-semibold text-red-700">Erreur de prédiction</p>
                  </div>
                  <p className="text-xs text-red-600 leading-relaxed">{predError}</p>
                </div>
              )}

              {/* ── Results state ── */}
              {prediction && !isAnalyzing && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-medical-500 animate-pulse" />
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-widest">
                        Top {prediction.predictions.length} Diagnostics
                      </p>
                    </div>
                    <Badge variant="outline" className="text-xs text-emerald-600 border-emerald-200">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      {prediction.model_version}
                    </Badge>
                  </div>

                  {prediction.predictions.map((pred, i) => (
                    <ConfidenceBar
                      key={`${pred.disease}-${i}`}
                      label={pred.disease}
                      confidence={pred.confidence}
                      rank={i}
                    />
                  ))}

                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-start gap-2">
                    <TrendingUp className="w-4 h-4 text-medical-500 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {prediction.disclaimer}
                    </p>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => { setPrediction(null); clearAll(); }}
                    className="w-full"
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    Nouvelle consultation
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
