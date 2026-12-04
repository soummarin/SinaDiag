import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { apiFetch, downloadTextFile } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type {
  AiChatResponse,
  AiStatusResponse,
  ExtractSymptomsResponse,
  GenerateReportResponse,
  PredictionResult,
  PredictResponse,
  RagClinicalContext,
  SymptomExplanation,
} from "@/types/medical";
import { toast } from "sonner";
import {
  Bot,
  User,
  Send,
  Stethoscope,
  Loader2,
  Sparkles,
  AlertTriangle,
  Copy,
  CheckCheck,
  RefreshCw,
  FileText,
  Download,
  Brain,
  BookOpen,
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  symptoms?: string[];
  semanticMatches?: Array<{ symptom: string; similarity: number }>;
  predictions?: PredictionResult[];
  explanations?: SymptomExplanation[];
  ragContext?: RagClinicalContext | null;
  provider?: string;
  report?: string;
  loading?: boolean;
  error?: boolean;
}

const QUICK_PROMPTS = [
  { label: "Fièvre & toux", text: "Patient avec fièvre élevée, toux persistante et fatigue depuis 3 jours." },
  { label: "Douleur thoracique", text: "Douleur thoracique, essoufflement et palpitations rapides." },
  { label: "Troubles digestifs", text: "Nausées, vomissements, douleurs abdominales et perte d'appétit." },
  { label: "Signes neurologiques", text: "Maux de tête sévères, vertiges, vision floue et raideur de la nuque." },
  { label: "Dermatologie", text: "Démangeaisons intenses, éruption cutanée et éruptions nodulaires sur la peau." },
  { label: "Profil métabolique", text: "Faim excessive, polyurie, fatigue chronique, vision floue et perte de poids." },
];

function normalizeConfidencePct(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const pct = value > 1 ? value : value * 100;
  return Math.min(100, Math.round(pct * 10) / 10);
}

function ConfidenceBar({ value, label }: { value: number; label: string }) {
  const pct = normalizeConfidencePct(value);
  const color =
    pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-rose-400";
  return (
    <div className="mb-2">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-700 dark:text-slate-300 font-medium truncate max-w-[220px]">
          {label}
        </span>
        <span className="font-bold text-slate-800 dark:text-slate-200 ml-2">
          {pct}%
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

function MessageBubble({
  msg,
  copiedId,
  generatingReportId,
  onCopy,
  onGenerateReport,
}: {
  msg: Message;
  copiedId: string | null;
  generatingReportId: string | null;
  onCopy: (id: string, text: string) => void;
  onGenerateReport: (msg: Message) => void;
}) {
  const isUser = msg.role === "user";

  if (msg.role === "system") {
    return (
      <div className="flex justify-center my-2">
        <span className="text-xs text-slate-400 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
          {msg.content}
        </span>
      </div>
    );
  }

  const isCopied = copiedId === msg.id;
  const isGeneratingReport = generatingReportId === msg.id;

  return (
    <div className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} mb-4`}>
      <div
        className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center shadow-sm ${
          isUser
            ? "bg-medical-600 text-white"
            : "bg-gradient-to-br from-blue-500 to-indigo-600 text-white"
        }`}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>

      <div className={`group min-w-0 flex-1 max-w-[calc(100%-3rem)] sm:max-w-[80%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
        <div
          className={`max-w-full break-words rounded-2xl px-4 py-3 shadow-sm ${
            isUser
              ? "bg-medical-600 text-white rounded-tr-sm"
              : msg.error
                ? "bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-tl-sm"
                : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-tl-sm"
          }`}
        >
          {msg.loading ? (
            <div className="flex items-center gap-2 py-1">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Analyse NLP + ML + RAG en cours…</span>
            </div>
          ) : (
            <>
              <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>

              {msg.symptoms && msg.symptoms.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide">
                    Symptômes détectés ({msg.symptoms.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.symptoms.map((s) => (
                      <Badge
                        key={s}
                        variant="secondary"
                        className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300"
                      >
                        {s.replace(/_/g, " ")}
                      </Badge>
                    ))}
                  </div>
                  {msg.semanticMatches && msg.semanticMatches.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-dashed border-slate-200 dark:border-slate-700">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Correspondances sémantiques TF-IDF (score cosinus)
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {msg.semanticMatches.map((m) => (
                          <Badge key={m.symptom} variant="outline" className="text-[11px] font-mono">
                            {m.symptom.replace(/_/g, " ")} ({m.similarity.toFixed(2)})
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {msg.predictions && msg.predictions.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide">
                    Hypothèses diagnostiques (Random Forest · vote non calibré)
                  </p>
                  {msg.predictions.slice(0, 5).map((p) => (
                    <ConfidenceBar
                      key={p.disease}
                      label={p.disease}
                      value={p.confidence}
                    />
                  ))}
                  <p className="text-xs text-amber-600 dark:text-amber-400 mt-2 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    Aide à la décision uniquement — validation clinique requise
                  </p>
                </div>
              )}

              {msg.explanations && msg.explanations.length > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2 uppercase tracking-wide flex items-center gap-1.5">
                    <Brain className="w-3.5 h-3.5 text-indigo-500" />
                    Explicabilité XAI (impact marginal des symptômes)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.explanations.slice(0, 5).map((exp) => (
                      <Badge
                        key={exp.symptom}
                        variant="outline"
                        className="text-xs border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300"
                      >
                        {exp.label}: {exp.delta_confidence >= 0 ? "+" : ""}
                        {exp.delta_confidence}%
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              {msg.ragContext && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600 text-xs space-y-1.5">
                  <p className="font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                    Référentiel RAG · {msg.ragContext.specialty}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">Examens :</span>{" "}
                    {msg.ragContext.recommended_exams.join(" · ")}
                  </p>
                  <p className="text-rose-600 dark:text-rose-400">
                    <span className="font-semibold">Drapeaux rouges :</span>{" "}
                    {msg.ragContext.red_flags.join(" · ")}
                  </p>
                </div>
              )}

              {msg.predictions && msg.predictions.length > 0 && !msg.report && (
                <div className="mt-3 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isGeneratingReport}
                    onClick={() => onGenerateReport(msg)}
                    className="text-xs h-8"
                  >
                    {isGeneratingReport ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 mr-1.5" />
                    )}
                    Générer le rapport clinique IA
                  </Button>
                </div>
              )}

              {msg.report && (
                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-600 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      Rapport clinique structuré
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 text-xs"
                      onClick={() => downloadTextFile(`rapport_${msg.predictions?.[0]?.disease || "sinadiag"}.txt`, msg.report!)}
                    >
                      <Download className="w-3.5 h-3.5 mr-1" />
                      Télécharger
                    </Button>
                  </div>
                  <pre className="text-xs bg-slate-50 dark:bg-slate-900 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap border border-slate-200 dark:border-slate-700">
                    {msg.report}
                  </pre>
                </div>
              )}
            </>
          )}
        </div>

        <div
          className={`flex flex-wrap items-center gap-2 max-w-full transition-opacity ${
            isUser ? "flex-row-reverse" : ""
          } ${isCopied ? "opacity-100" : "opacity-60 group-hover:opacity-100"}`}
        >
          <span className="text-xs text-slate-400">
            {msg.timestamp.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
            {!msg.loading && !isUser && msg.provider
              ? ` · ${
                  msg.provider === "rag_clinical_kb"
                    ? "Fallback RAG déterministe (sans LLM)"
                    : msg.provider === "gemini"
                      ? "Gemini Flash"
                      : `Ollama (${msg.provider})`
                }`
              : ""}
          </span>
          {!msg.loading && !isUser && (
            <button
              type="button"
              onClick={() => onCopy(msg.id, msg.report || msg.content)}
              className="text-slate-400 hover:text-slate-600 transition-colors"
              aria-label="Copier la réponse"
              title="Copier"
            >
              {isCopied ? (
                <CheckCheck className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Assistant() {
  const { token } = useAuth();
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Bonjour ! Je suis l'assistant IA clinique de SinaDiag.\n\n" +
        "Décrivez les symptômes du patient en français ou en anglais :\n" +
        "• Extraction NLP + correspondance sémantique TF-IDF\n" +
        "• Prédiction Random Forest (41 pathologies) + Explicabilité XAI\n" +
        "• Base de connaissances clinique RAG + génération de rapport\n\n" +
        "Essayez un raccourci ci-dessous ou saisissez votre note clinique.",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [generatingReportId, setGeneratingReportId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<AiStatusResponse>("/api/ai/status", token ? { token } : {})
      .then(setAiStatus)
      .catch(() => setAiStatus(null));
  }, [token]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages]);

  const handleCopy = useCallback((id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
      toast.success("Copié dans le presse-papiers");
    });
  }, []);

  const handleGenerateReport = useCallback(
    async (msg: Message) => {
      if (!msg.predictions?.length || !msg.symptoms?.length) return;
      setGeneratingReportId(msg.id);
      try {
        const formData = new FormData();
        formData.append("symptoms", msg.symptoms.join(","));
        formData.append("top_diagnosis", msg.predictions[0].disease);
        formData.append("all_predictions", JSON.stringify(msg.predictions));
        const res = await apiFetch<GenerateReportResponse>("/api/ai/generate-report", {
          method: "POST",
          body: formData,
          ...(token ? { token } : {}),
        });
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, report: res.report } : m))
        );
        toast.success("Rapport clinique généré");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Échec de génération du rapport");
      } finally {
        setGeneratingReportId(null);
      }
    },
    [token]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || isLoading) return;

      const userMsg: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: text.trim(),
        timestamp: new Date(),
      };
      const loadingMsg: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: "",
        timestamp: new Date(),
        loading: true,
      };

      setMessages((prev) => [...prev, userMsg, loadingMsg]);
      setInput("");
      setIsLoading(true);

      const authOpt = token ? { token } : {};

      try {
        const extract = await apiFetch<ExtractSymptomsResponse>("/api/ai/extract-symptoms", {
          method: "POST",
          body: { text: text.trim() },
          ...authOpt,
        });

        let replyContent = "";
        let predictions: PredictionResult[] = [];
        let explanations: SymptomExplanation[] = [];
        let ragContext: RagClinicalContext | null = null;
        let providerUsed: string | undefined;

        if (extract.symptom_count === 0) {
          const chatResp = await apiFetch<AiChatResponse>("/api/ai/chat", {
            method: "POST",
            body: { message: text.trim(), context: "general" },
            ...authOpt,
          });
          replyContent = chatResp.reply;
          providerUsed = chatResp.provider;
          if (chatResp.rag_references && chatResp.rag_references.length > 0) {
            ragContext = chatResp.rag_references[0];
          }
        } else {
          const predictResp = await apiFetch<PredictResponse>("/api/predict", {
            method: "POST",
            body: { symptoms: extract.detected_symptoms },
            ...authOpt,
          });

          predictions = predictResp.predictions;
          explanations = predictResp.explanations ?? [];
          ragContext = predictResp.rag_context ?? null;
          const top1 = predictions[0];
          const topPct = normalizeConfidencePct(top1?.confidence || 0);

          replyContent =
            `Extraction NLP (${extract.method}) : ${extract.symptom_count} symptôme(s) identifié(s).\n\n` +
            `Hypothèse principale : ${top1?.disease} (${topPct}% — vote Random Forest).`;

          try {
            const commentary = await apiFetch<AiChatResponse>("/api/ai/chat", {
              method: "POST",
              body: {
                message: text.trim(),
                context: "diagnosis_commentary",
                top_diagnosis: top1?.disease,
                symptoms: extract.detected_symptoms,
              },
              ...authOpt,
            });
            providerUsed = commentary.provider;
            replyContent += `\n\n${commentary.reply}`;
          } catch {
            // Commentaire LLM optionnel — le diagnostic ML + RAG reste complet
          }
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === loadingMsg.id
              ? {
                  ...m,
                  content: replyContent,
                  symptoms: extract.detected_symptoms,
                  semanticMatches: extract.semantic_matches,
                  predictions,
                  explanations,
                  ragContext,
                  provider: providerUsed,
                  loading: false,
                }
              : m
          )
        );
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Erreur inconnue";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === loadingMsg.id
              ? { ...m, content: `Erreur : ${errMsg}`, loading: false, error: true }
              : m
          )
        );
        toast.error("Erreur lors de l'analyse");
      } finally {
        setIsLoading(false);
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    },
    [isLoading, token]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const clearChat = () => {
    setMessages((prev) => [prev[0]]);
    toast.success("Conversation effacée");
  };

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] max-w-4xl w-full min-w-0 mx-auto gap-4">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <SidebarTrigger className="shrink-0" />
          <div className="w-10 h-10 shrink-0 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-md">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 truncate">
              Assistant IA Médical
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              NLP · XAI · RAG Clinique · Diagnostic différentiel
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {aiStatus && (
            <div className="hidden sm:flex items-center gap-1.5 text-xs">
              <div
                className={`w-2 h-2 rounded-full ${
                  aiStatus.ollama_available || aiStatus.gemini_available
                    ? "bg-emerald-500 animate-pulse"
                    : "bg-sky-500"
                }`}
              />
              <span className="text-slate-500 dark:text-slate-400">
                {aiStatus.active_provider}
              </span>
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={clearChat} title="Effacer la conversation">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {aiStatus && (
        <div className="flex flex-wrap items-center gap-2 text-xs bg-white dark:bg-slate-900 rounded-xl px-4 py-2 border border-slate-200 dark:border-slate-700">
          <Stethoscope className="w-4 h-4 text-medical-600" />
          <span className="text-slate-600 dark:text-slate-400">Pipeline actif :</span>
          <Badge variant={aiStatus.spacy_available ? "default" : "outline"} className="text-xs">
            NLP ({aiStatus.symptom_vocab_size ?? 150}+ termes)
          </Badge>
          <Badge variant="default" className="text-xs bg-medical-600">
            RF + XAI ({aiStatus.feature_count ?? 132})
          </Badge>
          <Badge variant={aiStatus.rag_available ? "default" : "outline"} className="text-xs bg-emerald-600">
            RAG ({aiStatus.kb_diseases ?? 41} pathologies)
          </Badge>
          <Badge
            variant={aiStatus.ollama_available || aiStatus.gemini_available ? "default" : "outline"}
            className="text-xs"
          >
            {aiStatus.ollama_available
              ? `Ollama (${aiStatus.ollama_model})`
              : aiStatus.gemini_available
                ? `Gemini (${aiStatus.gemini_model || "2.5-flash"})`
                : "RAG Clinique local (fallback sans LLM)"}
          </Badge>
        </div>
      )}

      <Card className="flex-1 min-w-0 overflow-hidden border-slate-200 dark:border-slate-700 shadow-sm">
        <ScrollArea className="h-full w-full [&_[data-radix-scroll-area-viewport]>div]:!block">
          <div className="p-3 sm:p-4 space-y-1 max-w-full">
            {messages.map((msg) => (
              <MessageBubble
                key={msg.id}
                msg={msg}
                copiedId={copiedId}
                generatingReportId={generatingReportId}
                onCopy={handleCopy}
                onGenerateReport={handleGenerateReport}
              />
            ))}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>
      </Card>

      {messages.length <= 2 && (
        <div className="flex gap-2 flex-wrap">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.label}
              type="button"
              onClick={() => sendMessage(qp.text)}
              disabled={isLoading}
              className="text-xs px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-medical-400 hover:text-medical-700 dark:hover:text-medical-400 transition-colors shadow-sm disabled:opacity-50"
            >
              {qp.label}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2 min-w-0">
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Décrivez les symptômes du patient en français ou en anglais…"
          disabled={isLoading}
          className="flex-1 min-w-0 h-12 rounded-xl border-slate-200 dark:border-slate-700 dark:bg-slate-800 text-sm"
          autoComplete="off"
        />
        <Button
          type="submit"
          disabled={isLoading || !input.trim()}
          aria-label="Envoyer"
          className="h-12 px-5 rounded-xl bg-medical-600 hover:bg-medical-700 shrink-0"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </Button>
      </form>

      <p className="text-center text-xs text-slate-400 dark:text-slate-500">
        Outil expérimental d'aide à la décision clinique uniquement — ne remplace pas l'examen médical.
      </p>
    </div>
  );
}
