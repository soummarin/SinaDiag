import { useState, useEffect, useMemo, useCallback } from "react";
import {
  AlertTriangle,
  Brain,
  ChevronDown,
  Loader2,
  Sparkles,
  Activity,
  Zap,
  Search,
  CheckCircle2,
  RefreshCw,
  TrendingUp,
  Shield,
  Save,
  History,
  Trash2,
  BookOpen,
  FileText,
  Download,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { toast } from "sonner";
import { apiFetch, ApiError, downloadTextFile } from "@/lib/api";
import type {
  ConsultationRecord,
  ExtractSymptomsResponse,
  GenerateReportResponse,
  ModelInfo,
  Patient,
  PredictResponse,
  SymptomItem,
} from "@/types/medical";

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

function ConfidenceBar({ label, confidence, rank }: { label: string; confidence: number; rank: number }) {
  const palette = [
    { bar: "bg-medical-600", text: "text-medical-700 dark:text-medical-300", badge: "bg-medical-100 text-medical-700" },
    { bar: "bg-sky-500", text: "text-sky-700 dark:text-sky-300", badge: "bg-sky-100 text-sky-700" },
    { bar: "bg-violet-500", text: "text-violet-700 dark:text-violet-300", badge: "bg-violet-100 text-violet-700" },
    { bar: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300", badge: "bg-emerald-100 text-emerald-700" },
    { bar: "bg-orange-500", text: "text-orange-700 dark:text-orange-300", badge: "bg-orange-100 text-orange-700" },
  ];
  const c = palette[rank] ?? palette[palette.length - 1];

  return (
    <div className="space-y-1.5 p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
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
        <div className={`h-full rounded-full ${c.bar} transition-all duration-1000 ease-out`} style={{ width: `${confidence}%` }} />
      </div>
    </div>
  );
}

const NO_PATIENT_VALUE = "__anonymous__";

export default function Consultation() {
  const [allSymptoms, setAllSymptoms] = useState<SymptomItem[]>([]);
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [history, setHistory] = useState<ConsultationRecord[]>([]);

  const [isLoadingSymptoms, setIsLoadingSymptoms] = useState(true);
  const [symptomsError, setSymptomsError] = useState<string | null>(null);

  const [selectedSymptoms, setSelectedSymptoms] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState<PredictResponse | null>(null);
  const [predError, setPredError] = useState<string | null>(null);

  const [selectedPatientId, setSelectedPatientId] = useState<string>(NO_PATIENT_VALUE);
  const [customPatientName, setCustomPatientName] = useState("");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [nlpNote, setNlpNote] = useState("");
  const [isExtractingNlp, setIsExtractingNlp] = useState(false);
  const [generatedReport, setGeneratedReport] = useState<string | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);

  const loadInitialData = useCallback(async () => {
    setIsLoadingSymptoms(true);
    setSymptomsError(null);
    try {
      const [syms, info, pts, hist] = await Promise.all([
        apiFetch<SymptomItem[]>("/api/symptoms"),
        apiFetch<ModelInfo>("/api/model/info").catch(() => null),
        apiFetch<Patient[]>("/api/patients").catch(() => []),
        apiFetch<ConsultationRecord[]>("/api/consultations").catch(() => []),
      ]);
      setAllSymptoms(syms);
      if (info) setModelInfo(info);
      setPatients(pts);
      setHistory(hist);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur inconnue";
      setSymptomsError(`Impossible de charger les symptômes : ${msg}`);
      toast.error("Connexion API échouée", { description: msg });
    } finally {
      setIsLoadingSymptoms(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  const activeCount = useMemo(
    () => Object.values(selectedSymptoms).filter(Boolean).length,
    [selectedSymptoms]
  );

  const groupedSymptoms = useMemo(() => {
    const groups: Record<string, SymptomItem[]> = {};
    for (const s of allSymptoms) {
      const cat = categorizeSymptom(s.key);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(s);
    }
    const ordered: { category: string; symptoms: SymptomItem[] }[] = [];
    for (const cat of CATEGORY_ORDER) {
      if (groups[cat]) ordered.push({ category: cat, symptoms: groups[cat] });
    }
    for (const [cat, syms] of Object.entries(groups)) {
      if (!CATEGORY_ORDER.includes(cat)) ordered.push({ category: cat, symptoms: syms });
    }
    return ordered;
  }, [allSymptoms]);

  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) return groupedSymptoms;
    const q = searchQuery.toLowerCase();
    return groupedSymptoms
      .map((g) => ({
        ...g,
        symptoms: g.symptoms.filter(
          (s) => s.label.toLowerCase().includes(q) || s.key.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.symptoms.length > 0);
  }, [groupedSymptoms, searchQuery]);

  const toggleSymptom = (key: string, value: boolean) => {
    setSelectedSymptoms((prev) => ({ ...prev, [key]: value }));
  };

  const clearAll = () => {
    setSelectedSymptoms({});
    setPrediction(null);
    setPredError(null);
    setGeneratedReport(null);
  };

  const handleExtractNlp = async () => {
    if (!nlpNote.trim() || isExtractingNlp) return;
    setIsExtractingNlp(true);
    try {
      const res = await apiFetch<ExtractSymptomsResponse>("/api/ai/extract-symptoms", {
        method: "POST",
        body: { text: nlpNote.trim() },
      });
      if (res.detected_symptoms.length === 0) {
        toast.info("Aucun symptôme reconnu dans la note clinique.");
        return;
      }
      setSelectedSymptoms((prev) => {
        const next = { ...prev };
        for (const sym of res.detected_symptoms) {
          next[sym] = true;
        }
        return next;
      });
      toast.success(`${res.symptom_count} symptôme(s) activé(s) via NLP (${res.method})`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Erreur lors de l'extraction NLP");
    } finally {
      setIsExtractingNlp(false);
    }
  };

  const handleGenerateAiReport = async () => {
    if (!prediction || prediction.predictions.length === 0 || isGeneratingReport) return;
    const activeKeys = Object.entries(selectedSymptoms)
      .filter(([, v]) => v)
      .map(([k]) => k);
    setIsGeneratingReport(true);
    try {
      const formData = new FormData();
      if (selectedPatientId !== NO_PATIENT_VALUE) {
        formData.append("patient_id", selectedPatientId);
      }
      formData.append("symptoms", activeKeys.join(","));
      formData.append("top_diagnosis", prediction.predictions[0].disease);
      formData.append("all_predictions", JSON.stringify(prediction.predictions));
      if (clinicalNotes.trim()) {
        formData.append("notes", clinicalNotes.trim());
      }
      const res = await apiFetch<GenerateReportResponse>("/api/ai/generate-report", {
        method: "POST",
        body: formData,
      });
      setGeneratedReport(res.report);
      setIsReportDialogOpen(true);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Échec de génération du rapport IA");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const analyzeSymptoms = async () => {
    if (activeCount === 0) return;
    setIsAnalyzing(true);
    setPredError(null);
    setPrediction(null);

    const activeKeys = Object.entries(selectedSymptoms)
      .filter(([, v]) => v)
      .map(([k]) => k);

    try {
      const data = await apiFetch<PredictResponse>("/api/predict", {
        method: "POST",
        body: { symptoms: activeKeys },
      });
      setPrediction(data);
      toast.success("Analyse complète !", { description: `${data.predictions.length} diagnostics générés.` });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur de prédiction";
      setPredError(msg);
      toast.error("Erreur de prédiction", { description: msg });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveConsultation = async () => {
    if (!prediction || prediction.predictions.length === 0) return;
    const top = prediction.predictions[0];
    const activeKeys = Object.entries(selectedSymptoms)
      .filter(([, v]) => v)
      .map(([k]) => k);

    const linkedPatient =
      selectedPatientId !== NO_PATIENT_VALUE ? patients.find((p) => p.id === selectedPatientId) : undefined;
    const patientName = linkedPatient
      ? `${linkedPatient.prenom ? `${linkedPatient.prenom} ` : ""}${linkedPatient.nom}`.trim()
      : customPatientName.trim() || "Patient externe";

    setIsSaving(true);
    try {
      const saved = await apiFetch<ConsultationRecord>("/api/consultations", {
        method: "POST",
        body: {
          patient_id: linkedPatient ? linkedPatient.id : null,
          patient_name: patientName,
          symptoms: activeKeys,
          predictions: prediction.predictions,
          predicted_disease: top.disease,
          confidence: top.confidence,
          model_version: prediction.model_version,
          notes: clinicalNotes.trim(),
        },
      });
      setHistory((prev) => [saved, ...prev]);
      toast.success("Consultation enregistrée dans le dossier !");
      setClinicalNotes("");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur lors de l'enregistrement.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteConsultation = async (id: string) => {
    try {
      await apiFetch(`/api/consultations/${id}`, { method: "DELETE" });
      setHistory((prev) => prev.filter((c) => c.id !== id));
      toast.success("Consultation supprimée.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur de suppression.";
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6 min-w-0 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 min-w-0">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <SidebarTrigger className="shrink-0 mt-1 sm:mt-0" />
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 dark:text-slate-100">Consultation IA</h1>
            <p className="text-slate-500 dark:text-slate-400 text-sm">
              Sélectionnez les symptômes observés pour obtenir un diagnostic assisté par IA et l'enregistrer
            </p>
          </div>
        </div>
        {!isLoadingSymptoms && allSymptoms.length > 0 && (
          <Badge variant="outline" className="self-start sm:self-auto text-medical-600 border-medical-300 max-w-full shrink-0">
            <Shield className="w-3 h-3 mr-1 shrink-0" />
            {modelInfo?.symptom_count ?? allSymptoms.length} symptômes · {modelInfo?.disease_count ?? 41} maladies
          </Badge>
        )}
      </div>

      <Tabs defaultValue="diagnostic">
        <TabsList className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 max-w-full h-auto flex-wrap">
          <TabsTrigger value="diagnostic">Nouveau Diagnostic IA</TabsTrigger>
          <TabsTrigger value="historique">
            <History className="w-4 h-4 mr-2" />
            Historique ({history.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="diagnostic" className="mt-4">
          <div className="flex flex-col lg:flex-row gap-6 min-h-[70vh]">
            {/* Symptom Selector */}
            <div className="flex-1 space-y-4 min-w-0">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm p-4 space-y-2">
                <Label htmlFor="nlp-symptom-input" className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-medical-600" />
                  Extraction automatique par NLP (texte clinique libre)
                </Label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    id="nlp-symptom-input"
                    placeholder="Ex: patient fébrile avec toux sèche, fatigue et douleurs musculaires…"
                    value={nlpNote}
                    onChange={(e) => setNlpNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleExtractNlp();
                      }
                    }}
                    className="h-10 rounded-xl border-slate-200 dark:border-slate-700"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={handleExtractNlp}
                    disabled={isExtractingNlp || nlpNote.trim().length < 3 || isLoadingSymptoms}
                    className="shrink-0 h-10 rounded-xl"
                  >
                    {isExtractingNlp ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Sparkles className="w-4 h-4 mr-1.5" />}
                    Extraire NLP
                  </Button>
                </div>
              </div>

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

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
                <div className="h-1 w-full bg-gradient-to-r from-medical-500 via-sky-500 to-violet-500" />

                {isLoadingSymptoms && (
                  <div className="flex flex-col items-center justify-center py-20 gap-4 text-slate-400">
                    <Loader2 className="w-10 h-10 animate-spin text-medical-500" />
                    <p className="text-sm font-medium">Chargement des symptômes…</p>
                  </div>
                )}

                {symptomsError && !isLoadingSymptoms && (
                  <div className="p-8 flex flex-col items-center gap-4 text-center">
                    <AlertTriangle className="w-10 h-10 text-amber-500" />
                    <div>
                      <p className="font-semibold text-slate-700 dark:text-slate-200">Serveur injoignable</p>
                      <p className="text-sm text-slate-500 mt-1">{symptomsError}</p>
                    </div>
                    <Button variant="outline" onClick={loadInitialData} className="mt-2">
                      <RefreshCw className="w-4 h-4 mr-2" /> Réessayer
                    </Button>
                  </div>
                )}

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
                              className="border border-slate-100 dark:border-slate-800 rounded-xl overflow-hidden data-[state=open]:border-medical-200"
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
                                  {activeCat > 0 && <Badge className="bg-medical-600 text-white text-xs mr-2">{activeCat}</Badge>}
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

            {/* AI Panel */}
            <div className="w-full lg:w-96 flex-shrink-0 min-w-0">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden lg:sticky lg:top-6">
                <div className="bg-gradient-to-br from-medical-600 to-sky-600 p-5">
                  <div className="flex items-center gap-3 mb-1">
                    <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-white">SinaDiag AI</h2>
                      <p className="text-xs text-blue-100">
                        {modelInfo?.model_version || "RF-v2.0"} · {modelInfo?.disease_count ?? 41} pathologies ·{" "}
                        {modelInfo?.symptom_count ?? allSymptoms.length} symptômes
                      </p>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-center justify-between">
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Symptômes actifs</span>
                    <span className="text-2xl font-bold text-medical-700 dark:text-medical-300">{activeCount}</span>
                  </div>

                  <div className="flex gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-3">
                    <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                      Outil d'aide à la décision. Le diagnostic final reste sous la responsabilité du médecin.
                    </p>
                  </div>

                  <Button
                    onClick={analyzeSymptoms}
                    disabled={isAnalyzing || activeCount === 0 || isLoadingSymptoms}
                    className="w-full bg-medical-600 hover:bg-medical-700 text-white font-semibold h-11 rounded-xl shadow-md"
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

                  {!isAnalyzing && !prediction && !predError && (
                    <div className="text-center py-6 space-y-3">
                      <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
                        <Brain className="w-7 h-7 text-slate-400" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">En attente d'analyse</p>
                        <p className="text-xs text-slate-400 mt-0.5">Sélectionnez au moins un symptôme</p>
                      </div>
                    </div>
                  )}

                  {predError && !isAnalyzing && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 space-y-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-red-500" />
                        <p className="text-sm font-semibold text-red-700 dark:text-red-300">Erreur de prédiction</p>
                      </div>
                      <p className="text-xs text-red-600 dark:text-red-300 leading-relaxed">{predError}</p>
                    </div>
                  )}

                  {prediction && !isAnalyzing && (
                    <div className="space-y-3 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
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
                        <ConfidenceBar key={`${pred.disease}-${i}`} label={pred.disease} confidence={pred.confidence} rank={i} />
                      ))}

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        Scores = parts de votes Random Forest (non calibrées, à visée exploratoire) · attribution XAI contrefactuelle.
                      </p>

                      {prediction.explanations && prediction.explanations.length > 0 && (
                        <div className="p-3 rounded-xl border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 space-y-2">
                          <p className="text-xs font-bold text-indigo-700 dark:text-indigo-300 uppercase tracking-wide flex items-center gap-1.5">
                            <Brain className="w-3.5 h-3.5" />
                            Explicabilité XAI (contribution)
                          </p>
                          <div className="space-y-1.5">
                            {prediction.explanations.slice(0, 5).map((exp) => (
                              <div key={exp.symptom} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-1.5 text-xs min-w-0">
                                <span className="text-slate-700 dark:text-slate-300 truncate min-w-0">{exp.label}</span>
                                <Badge variant="outline" className="text-[11px] font-mono shrink-0">
                                  {exp.delta_confidence >= 0 ? "+" : ""}
                                  {exp.delta_confidence}% · imp {exp.global_importance}%
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {prediction.rag_context && (
                        <div className="p-3 rounded-xl border border-emerald-100 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-1.5 text-xs break-words">
                          <p className="font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5" />
                            RAG · {prediction.rag_context.specialty}
                          </p>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            {prediction.rag_context.summary}
                          </p>
                          <p className="text-slate-700 dark:text-slate-200">
                            <span className="font-semibold">Examens :</span>{" "}
                            {prediction.rag_context.recommended_exams.join(", ")}
                          </p>
                          <p className="text-rose-600 dark:text-rose-400">
                            <span className="font-semibold">Drapeaux rouges :</span>{" "}
                            {prediction.rag_context.red_flags.join(", ")}
                          </p>
                        </div>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isGeneratingReport}
                        onClick={handleGenerateAiReport}
                        className="w-full"
                      >
                        {isGeneratingReport ? (
                          <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                        ) : (
                          <FileText className="w-3.5 h-3.5 mr-1.5" />
                        )}
                        Générer le rapport clinique IA
                      </Button>

                      {/* Save consultation to DB */}
                      <div className="pt-2 space-y-3 border-t border-slate-200 dark:border-slate-700">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Associer à un patient</Label>
                          <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
                            <SelectTrigger className="h-9">
                              <SelectValue placeholder="Sélectionner un patient" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={NO_PATIENT_VALUE}>Patient externe / non enregistré</SelectItem>
                              {patients.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.prenom ? `${p.prenom} ${p.nom}` : p.nom} ({p.id})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {selectedPatientId === NO_PATIENT_VALUE && (
                          <Input
                            placeholder="Nom du patient (optionnel)"
                            value={customPatientName}
                            onChange={(e) => setCustomPatientName(e.target.value)}
                            className="h-9"
                          />
                        )}

                        <Textarea
                          placeholder="Notes cliniques du médecin..."
                          value={clinicalNotes}
                          onChange={(e) => setClinicalNotes(e.target.value)}
                          rows={2}
                        />

                        <Button
                          onClick={handleSaveConsultation}
                          disabled={isSaving}
                          className="w-full medical-gradient"
                        >
                          <Save className="w-4 h-4 mr-2" />
                          {isSaving ? "Enregistrement..." : "Sauvegarder la consultation"}
                        </Button>
                      </div>

                      <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 flex items-start gap-2">
                        <TrendingUp className="w-4 h-4 text-medical-500 mt-0.5 flex-shrink-0" />
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {prediction.disclaimer}
                        </p>
                      </div>

                      <Button variant="outline" size="sm" onClick={clearAll} className="w-full">
                        <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                        Nouvelle consultation
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="historique" className="mt-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-6">
            {history.length === 0 ? (
              <div className="text-center py-12 text-slate-500 dark:text-slate-400">
                <History className="w-10 h-10 mx-auto mb-3 opacity-40" />
                <p>Aucune consultation IA sauvegardée pour le moment.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800 dark:text-slate-100">{item.patient_name}</span>
                        <Badge className="bg-medical-100 text-medical-700 dark:bg-sky-900/40 dark:text-sky-300">
                          {item.predicted_disease} ({item.confidence}%)
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(item.date).toLocaleString("fr-FR")} · {item.symptoms.length} symptôme(s)
                      </p>
                      {item.notes && <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{item.notes}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Supprimer consultation ${item.id}`}
                      onClick={() => handleDeleteConsultation(item.id)}
                      className="text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2">
              <span>Rapport Clinique IA Structuré</span>
              {generatedReport && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadTextFile(
                      `rapport_${prediction?.predictions[0]?.disease || "sinadiag"}.txt`,
                      generatedReport
                    )
                  }
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  Télécharger (.txt)
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          {generatedReport && (
            <pre className="text-xs leading-relaxed bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 whitespace-pre-wrap">
              {generatedReport}
            </pre>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
