import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileImage,
  Info,
  Loader2,
  Scan,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { API_BASE_URL, TOKEN_STORAGE_KEY, apiFetch, ApiError } from "@/lib/api";
import type { ModelInfo, VisionPredictResponse } from "@/types/medical";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

interface UploadProgressOptions {
  path: string;
  formData: FormData;
  onProgress: (percent: number) => void;
}

function uploadWithProgress<T>({ path, formData, onProgress }: UploadProgressOptions): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const url = `${API_BASE_URL}${path}`;
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    xhr.open("POST", url, true);
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let parsed: unknown = null;
      if (xhr.responseText) {
        try {
          parsed = JSON.parse(xhr.responseText);
        } catch {
          parsed = xhr.responseText;
        }
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve(parsed as T);
        return;
      }
      const detail =
        parsed && typeof parsed === "object" && "detail" in parsed
          ? String((parsed as { detail: unknown }).detail)
          : `Erreur HTTP ${xhr.status}`;
      reject(new ApiError(detail, xhr.status));
    };

    xhr.onerror = () => {
      reject(new ApiError("Impossible de contacter le serveur backend.", 0));
    };

    xhr.send(formData);
  });
}

export default function Scanner() {
  const fileInputId = useId();
  const contextInputId = useId();
  const progressLabelId = useId();
  const labelInputId = useId();
  const datasetNotesId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null);
  const [modelError, setModelError] = useState<string | null>(null);
  const [isLoadingInfo, setIsLoadingInfo] = useState(true);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [symptomsContext, setSymptomsContext] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<VisionPredictResponse | null>(null);
  const [statusMessage, setStatusMessage] = useState("");

  const [datasetLabel, setDatasetLabel] = useState("");
  const [datasetNotes, setDatasetNotes] = useState("");
  const [isUploadingDataset, setIsUploadingDataset] = useState(false);
  const [datasetStatus, setDatasetStatus] = useState<string | null>(null);

  const loadModelInfo = useCallback(async () => {
    setIsLoadingInfo(true);
    setModelError(null);
    try {
      const info = await apiFetch<ModelInfo>("/api/model/info");
      setModelInfo(info);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de vérifier le modèle Vision.";
      setModelError(msg);
    } finally {
      setIsLoadingInfo(false);
    }
  }, []);

  useEffect(() => {
    loadModelInfo();
  }, [loadModelInfo]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFileError(null);
    setAnalysisError(null);
    setAnalysisResult(null);
    setDatasetStatus(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setSelectedFile(null);
      setFileError("Format non supporté. Utilisez une image JPG, PNG ou WebP.");
      return;
    }
    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) {
      setSelectedFile(null);
      setFileError("La taille de l'image doit être comprise entre 1 octet et 10 Mo.");
      return;
    }

    setSelectedFile(file);
  };

  const clearSelection = () => {
    setSelectedFile(null);
    setFileError(null);
    setAnalysisError(null);
    setAnalysisResult(null);
    setUploadProgress(null);
    setStatusMessage("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAnalyzeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || isAnalyzing) return;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setAnalysisResult(null);
    setUploadProgress(0);
    setStatusMessage("Téléversement et analyse de l'image en cours...");

    const formData = new FormData();
    formData.append("file", selectedFile);
    if (symptomsContext.trim()) {
      formData.append("symptoms", symptomsContext.trim());
    }

    try {
      const response = await uploadWithProgress<VisionPredictResponse>({
        path: "/api/predict_image",
        formData,
        onProgress: (pct) => setUploadProgress(pct),
      });
      setAnalysisResult(response);
      if (response.model_available) {
        setStatusMessage("Analyse d'image terminée.");
        toast.success("Analyse terminée");
      } else {
        setStatusMessage("Image validée. Le modèle Vision CNN n'est pas déployé sur le serveur.");
        toast.info("Modèle Vision indisponible", {
          description: "L'image a été validée, mais aucune inférence clinique n'est disponible.",
        });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Échec de l'analyse de l'image.";
      setAnalysisError(msg);
      setStatusMessage(`Erreur d'analyse : ${msg}`);
      toast.error("Erreur d'analyse", { description: msg });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDatasetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !datasetLabel.trim() || isUploadingDataset) return;

    setIsUploadingDataset(true);
    setDatasetStatus(null);
    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("label", datasetLabel.trim());
    if (datasetNotes.trim()) {
      formData.append("notes", datasetNotes.trim());
    }

    try {
      const res = await apiFetch<{ status: string; label: string; message: string }>("/api/dataset/upload", {
        method: "POST",
        body: formData,
      });
      setDatasetLabel("");
      setDatasetNotes("");
      setDatasetStatus(`Image enregistrée dans la classe « ${res.label} ».`);
      toast.success("Contribution enregistrée", { description: res.message });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Échec de l'envoi vers le dataset.";
      toast.error("Erreur contribution dataset", { description: msg });
    } finally {
      setIsUploadingDataset(false);
    }
  };

  const visionReady = Boolean(modelInfo?.vision_model_ready);
  const visionArch = modelInfo?.vision_architecture || "EfficientNet-B3 / PyTorch CNN";

  return (
    <div className="space-y-6 max-w-6xl mx-auto min-w-0 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <SidebarTrigger className="shrink-0 mt-1 sm:mt-0" />
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <Scan className="w-6 h-6 sm:w-7 sm:h-7 text-medical-600 shrink-0" aria-hidden="true" />
              <span className="break-words">Scanner Médical IA</span>
            </h1>
            <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm sm:text-base break-words">
              Analyse d'imagerie médicale par réseau de neurones convolutif ({visionReady ? visionArch : "PyTorch CNN"}) et collecte de dataset.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isLoadingInfo ? (
            <Badge variant="outline" className="py-1.5 px-3">
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" aria-hidden="true" />
              Vérification du modèle…
            </Badge>
          ) : modelError ? (
            <Badge variant="destructive" className="py-1.5 px-3">
              Serveur inaccessible
            </Badge>
          ) : visionReady ? (
            <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white py-1.5 px-3">
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Modèle Vision Opérationnel
            </Badge>
          ) : (
            <Badge variant="outline" className="border-amber-500 text-amber-700 dark:text-amber-400 py-1.5 px-3">
              <AlertTriangle className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              Modèle Vision Non Déployé
            </Badge>
          )}
        </div>
      </div>

      {/* Polite status region for screen readers */}
      <div className="sr-only" aria-live="polite" role="status">
        {statusMessage}
      </div>

      {/* Explicit Medical Disclaimer */}
      <div className="rounded-xl border border-amber-300 bg-amber-50/80 dark:border-amber-900/50 dark:bg-amber-950/30 p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-sm text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-semibold">Avertissement Clinique — Aide à la Décision Uniquement</p>
          <p>
            Les prédictions produites par les modèles d'intelligence artificielle constituent une aide à
            l'orientation clinique et ne remplacent en aucun cas l'interprétation radiologique ou le diagnostic
            d'un médecin qualifié.
          </p>
        </div>
      </div>

      {/* Model Status Info */}
      {!isLoadingInfo && modelInfo && (
        <Card className="border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardContent className="pt-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {visionReady
                  ? `Pipeline d'inférence visuelle ${visionArch} actif`
                  : "Aucun poids entraîné (medical_vision_model_v1.pth) déployé"}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Modalités supportées :{" "}
                {(modelInfo.vision_supported_modalities ?? ["Radiographie thoracique", "Dermatologie", "IRM"]).join(
                  " • "
                )}
              </p>
              {modelInfo.vision_classes && modelInfo.vision_classes.length > 0 && (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Classes reconnues ({modelInfo.vision_classes.length}) : {modelInfo.vision_classes.join(", ")}
                </p>
              )}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
              Formats : {(modelInfo.vision_supported_formats ?? ["JPG", "PNG", "WebP"]).join(", ")} (max 10 Mo)
            </div>
          </CardContent>
        </Card>
      )}

      {modelError && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 dark:bg-red-950/30 p-4 text-sm text-red-700 dark:text-red-300 flex items-center justify-between">
          <span>{modelError}</span>
          <Button type="button" variant="outline" size="sm" onClick={loadModelInfo}>
            Réessayer
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2 min-w-0">
        {/* Upload & Analysis Form */}
        <Card className="min-w-0 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <CardHeader>
            <CardTitle>Importer une image médicale</CardTitle>
            <CardDescription>
              Sélectionnez une radiographie, image dermatologique ou coupe IRM/Scanner pour validation et analyse.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAnalyzeSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor={fileInputId}>
                  Fichier image (JPG, PNG, WebP — max 10 Mo) <span aria-hidden="true">*</span>
                </Label>
                <Input
                  ref={fileInputRef}
                  id={fileInputId}
                  name="medical_image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  required
                  aria-describedby={fileError ? "scanner-file-error" : undefined}
                  aria-invalid={fileError ? "true" : undefined}
                  className="cursor-pointer w-full min-w-0 max-w-full bg-slate-50 dark:bg-slate-800"
                />
                {fileError && (
                  <p id="scanner-file-error" role="alert" className="text-sm text-red-600 dark:text-red-400">
                    {fileError}
                  </p>
                )}
              </div>

              {previewUrl && selectedFile && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-950/5 dark:bg-slate-950">
                  <img
                    src={previewUrl}
                    alt={`Aperçu de ${selectedFile.name}`}
                    className="w-full max-h-72 object-contain mx-auto"
                  />
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-white/90 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 text-xs min-w-0">
                    <span className="flex items-center gap-1.5 font-medium min-w-0 flex-1">
                      <FileImage className="w-4 h-4 text-medical-600 shrink-0" aria-hidden="true" />
                      <span className="truncate">{selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} Ko)</span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearSelection}
                      aria-label="Retirer l'image sélectionnée"
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor={contextInputId}>Contexte clinique / symptômes associés (optionnel)</Label>
                <Textarea
                  id={contextInputId}
                  name="symptoms_context"
                  placeholder="Ex: toux persistante, fièvre depuis 4 jours, douleur thoracique..."
                  value={symptomsContext}
                  onChange={(e) => setSymptomsContext(e.target.value)}
                  rows={3}
                />
              </div>

              {uploadProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span id={progressLabelId}>
                      {isAnalyzing ? "Envoi et analyse..." : "Envoi terminé"}
                    </span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <progress
                    value={uploadProgress}
                    max={100}
                    aria-labelledby={progressLabelId}
                    className="w-full h-2.5 rounded-full overflow-hidden accent-medical-600"
                  />
                </div>
              )}

              {analysisError && (
                <div role="alert" className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300">
                  {analysisError}
                </div>
              )}

              <Button
                type="submit"
                disabled={!selectedFile || isAnalyzing}
                className="w-full h-auto min-h-10 py-2.5 whitespace-normal text-center bg-medical-600 hover:bg-medical-700 text-white"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                    Analyse en cours…
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 mr-2" aria-hidden="true" />
                    Lancer la validation & l'analyse IA
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Results & Dataset Contribution */}
        <div className="min-w-0 space-y-6">
          <Card className="min-w-0 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <CardHeader>
              <CardTitle>Résultat de l'analyse</CardTitle>
              <CardDescription className="break-words">
                Sortie directe de l'API `/api/predict_image`. Aucune prédiction simulée n'est générée.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!analysisResult ? (
                <div className="text-center py-10 text-slate-500 dark:text-slate-400 space-y-2">
                  <Info className="w-8 h-8 mx-auto opacity-60" aria-hidden="true" />
                  <p className="text-sm">Importez une image et lancez l'analyse pour voir les résultats.</p>
                </div>
              ) : !analysisResult.model_available ? (
                <div className="space-y-4">
                  <div className="rounded-xl border border-amber-300 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20 p-4 space-y-2">
                    <p className="text-sm font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                      Inférence Vision Indisponible ({analysisResult.model_version})
                    </p>
                    <p className="text-sm text-amber-900 dark:text-amber-200">{analysisResult.disclaimer}</p>
                    <div className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-amber-200/70 dark:border-amber-900/40">
                      Image validée : format{" "}
                      <span className="font-semibold uppercase">{analysisResult.image_info.format}</span> •{" "}
                      {(analysisResult.image_info.size_bytes / 1024).toFixed(1)} Ko
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Modèle : {analysisResult.model_version}</span>
                    <span className="uppercase">
                      {analysisResult.image_info.format} • {(analysisResult.image_info.size_bytes / 1024).toFixed(1)} Ko
                    </span>
                  </div>
                  <div className="space-y-3">
                    {analysisResult.predictions.map((item, idx) => (
                      <div
                        key={`${item.disease}-${idx}`}
                        className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-sm font-semibold">
                          <span>
                            {idx + 1}. {item.disease}
                          </span>
                          <span className="text-medical-600">{item.confidence}%</span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-medical-600 rounded-full"
                            style={{ width: `${Math.min(100, Math.max(0, item.confidence))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs italic text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    {analysisResult.disclaimer}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Dataset Contribution */}
          <Card className="min-w-0 border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Database className="w-5 h-5 text-medical-600 shrink-0" aria-hidden="true" />
                Contribuer au dataset médical
              </CardTitle>
              <CardDescription className="break-words">
                Enregistrez une image annotée dans le répertoire d'entraînement (`POST /api/dataset/upload`) pour
                entraîner `train_vision.py`.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDatasetSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor={labelInputId}>
                    Diagnostic réel (Classe) <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id={labelInputId}
                    name="dataset_label"
                    placeholder="Ex: pneumonie, normal, dermatite..."
                    value={datasetLabel}
                    onChange={(e) => setDatasetLabel(e.target.value)}
                    required
                    disabled={!selectedFile}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={datasetNotesId}>Observations (optionnel)</Label>
                  <Textarea
                    id={datasetNotesId}
                    name="dataset_notes"
                    placeholder="Notes radiologiques pour annotation..."
                    value={datasetNotes}
                    onChange={(e) => setDatasetNotes(e.target.value)}
                    rows={2}
                    disabled={!selectedFile}
                  />
                </div>
                {datasetStatus && (
                  <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">
                    {datasetStatus}
                  </p>
                )}
                <Button
                  type="submit"
                  variant="outline"
                  disabled={!selectedFile || !datasetLabel.trim() || isUploadingDataset}
                  className="w-full h-auto min-h-10 py-2.5 whitespace-normal text-center"
                >
                  {isUploadingDataset ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                      Envoi au dataset…
                    </>
                  ) : (
                    <>
                      <Database className="w-4 h-4 mr-2" aria-hidden="true" />
                      Ajouter l'image au dataset d'entraînement
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
