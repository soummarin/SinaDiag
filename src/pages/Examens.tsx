import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search,
  Plus,
  Filter,
  MoreVertical,
  Eye,
  Download,
  Stethoscope,
  TestTube,
  Brain,
  Heart,
  Activity,
  Calendar,
  User,
  FileText,
  Edit,
  Trash2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ExamenForm, { type ExamenFormPayload } from "@/components/ExamenForm";
import ExamenDetailsModal from "@/components/ExamenDetailsModal";
import { toast } from "sonner";
import { apiFetch, ApiError, downloadTextFile, printStructuredReport } from "@/lib/api";
import type { Examen, Patient } from "@/types/medical";

const ALL_VALUE = "__all__";

const Examens = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("tous");
  const [statutFilter, setStatutFilter] = useState(ALL_VALUE);
  const [urgenceFilter, setUrgenceFilter] = useState(ALL_VALUE);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedExamen, setSelectedExamen] = useState<Examen | null>(null);
  const [editingExamen, setEditingExamen] = useState<Examen | null>(null);
  const { user } = useAuth();
  const [examensData, setExamensData] = useState<Examen[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const defaultMedecin = user
    ? `Dr. ${user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.full_name || ""}`.trim()
    : "";

  const fetchExamens = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const [exs, pts] = await Promise.all([
        apiFetch<Examen[]>(`/api/dynamic/examens?doctor_id=${encodeURIComponent(user.id)}`),
        apiFetch<Patient[]>(`/api/patients?doctor_id=${encodeURIComponent(user.id)}`).catch(() => []),
      ]);
      setExamensData(exs);
      setPatients(pts);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de charger les examens.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchExamens();
  }, [fetchExamens]);

  const filteredExamens = examensData.filter((examen) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      (examen.patient || "").toLowerCase().includes(q) ||
      (examen.diagnostic || "").toLowerCase().includes(q) ||
      (examen.medecin || "").toLowerCase().includes(q) ||
      (examen.categorie || "").toLowerCase().includes(q);
    const matchesTab = activeTab === "tous" || examen.type === activeTab;
    const matchesStatut = statutFilter === ALL_VALUE || examen.statut === statutFilter;
    const matchesUrgence = urgenceFilter === ALL_VALUE || examen.urgence === urgenceFilter;
    return matchesSearch && matchesTab && matchesStatut && matchesUrgence;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "clinique":
        return <Stethoscope className="w-4 h-4" />;
      case "paraclinique":
        return <TestTube className="w-4 h-4" />;
      case "orientation":
        return <Brain className="w-4 h-4" />;
      case "evacuation":
        return <Heart className="w-4 h-4" />;
      default:
        return <Activity className="w-4 h-4" />;
    }
  };

  const getTypeBadge = (type: string) => {
    const colors: Record<string, string> = {
      clinique: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
      paraclinique: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
      orientation: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
      evacuation: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    };
    return colors[type] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const getStatutBadge = (statut: string) => {
    const colors: Record<string, string> = {
      Terminé: "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300",
      "En attente": "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
      "Résultats disponibles": "bg-medical-100 text-medical-700 dark:bg-sky-900/40 dark:text-sky-300",
      Évacué: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    };
    return colors[statut] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const getUrgenceBadge = (urgence: string) => {
    const colors: Record<string, string> = {
      Normal: "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300",
      Urgent: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
      Critique: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    };
    return colors[urgence] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const handleNewExamen = () => {
    setEditingExamen(null);
    setIsFormOpen(true);
  };

  const handleEditExamen = (examen: Examen) => {
    setEditingExamen(examen);
    setIsDetailsOpen(false);
    setIsFormOpen(true);
  };

  const handleViewDetails = (examen: Examen) => {
    setSelectedExamen(examen);
    setIsDetailsOpen(true);
  };

  const handleDeleteExamen = async (examenId: string) => {
    try {
      await apiFetch(`/api/dynamic/examens/${examenId}`, { method: "DELETE" });
      setExamensData((prev) => prev.filter((e) => e.id !== examenId));
      setIsDetailsOpen(false);
      toast.success(`Examen ${examenId} supprimé.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Échec de la suppression.";
      toast.error(msg);
    }
  };

  const handleSubmitExamen = async (examenData: ExamenFormPayload) => {
    try {
      const data = editingExamen
        ? await apiFetch<Examen>(`/api/dynamic/examens/${editingExamen.id}`, {
            method: "PUT",
            body: examenData,
          })
        : await apiFetch<Examen>("/api/dynamic/examens", {
            method: "POST",
            body: examenData,
          });

      if (editingExamen) {
        setExamensData((prev) => prev.map((e) => (e.id === data.id ? data : e)));
      } else {
        setExamensData((prev) => [data, ...prev]);
      }
      setIsFormOpen(false);
      toast.success(editingExamen ? `Examen ${data.id} modifié.` : `Examen ${data.id} créé.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible d'enregistrer l'examen.";
      toast.error(msg);
    }
  };

  const handleDownloadReport = (examen: Examen) => {
    const content = [
      `SINADIAG - RAPPORT D'EXAMEN MÉDICAL (${examen.id})`,
      `================================================`,
      `Date       : ${examen.date}`,
      `Patient    : ${examen.patient} ${examen.patientId ? `(${examen.patientId})` : ""}`,
      `Médecin    : ${examen.medecin}`,
      `Type       : ${examen.type} / ${examen.categorie}`,
      `Urgence    : ${examen.urgence}`,
      `Statut     : ${examen.statut}`,
      ``,
      `DIAGNOSTIC :`,
      examen.diagnostic,
      ``,
      `ORIENTATION / RECOMMANDATIONS :`,
      examen.orientation,
    ].join("\n");
    downloadTextFile(`rapport_examen_${examen.id}.txt`, content);
    toast.success(`Rapport ${examen.id} téléchargé.`);
  };

  const handlePrintReport = (examen: Examen) => {
    const ok = printStructuredReport(
      `Rapport d'Examen Médical — ${examen.id}`,
      `${examen.categorie} (${examen.type}) · Date : ${examen.date}`,
      [
        {
          heading: "Informations Patient & Praticien",
          rows: [
            { label: "Patient", value: `${examen.patient}${examen.patientId ? ` (${examen.patientId})` : ""}` },
            { label: "Médecin traitant", value: examen.medecin },
            { label: "Urgence", value: examen.urgence },
            { label: "Statut", value: examen.statut },
          ],
        },
        {
          heading: "Observations Cliniques",
          rows: [
            { label: "Diagnostic", value: examen.diagnostic },
            { label: "Orientation", value: examen.orientation },
          ],
        },
      ]
    );
    if (!ok) {
      toast.error("Autorisez les fenêtres contextuelles pour imprimer le rapport.");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Examens Médicaux</h1>
            <p className="text-slate-600 dark:text-slate-400">Clinique, paraclinique, orientation et évacuation</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={handleNewExamen}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvel Examen
        </Button>
      </div>

      {/* Search and Filters */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par patient, diagnostic ou médecin..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="md:w-auto">
                  <Filter className="w-4 h-4 mr-2" />
                  Filtres
                  {(statutFilter !== ALL_VALUE || urgenceFilter !== ALL_VALUE) && (
                    <Badge className="ml-2 bg-medical-600 text-white">Actifs</Badge>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 space-y-4" align="end">
                <div className="space-y-2">
                  <Label>Statut</Label>
                  <Select value={statutFilter} onValueChange={setStatutFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_VALUE}>Tous</SelectItem>
                      <SelectItem value="En attente">En attente</SelectItem>
                      <SelectItem value="Terminé">Terminé</SelectItem>
                      <SelectItem value="Résultats disponibles">Résultats disponibles</SelectItem>
                      <SelectItem value="Évacué">Évacué</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Urgence</Label>
                  <Select value={urgenceFilter} onValueChange={setUrgenceFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_VALUE}>Toutes</SelectItem>
                      <SelectItem value="Normal">Normal</SelectItem>
                      <SelectItem value="Urgent">Urgent</SelectItem>
                      <SelectItem value="Critique">Critique</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setStatutFilter(ALL_VALUE);
                    setUrgenceFilter(ALL_VALUE);
                  }}
                >
                  Réinitialiser
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="tous" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Tous ({examensData.length})
          </TabsTrigger>
          <TabsTrigger value="clinique" className="data-[state=active]:bg-blue-100 data-[state=active]:text-slate-900">
            Clinique ({examensData.filter((e) => e.type === "clinique").length})
          </TabsTrigger>
          <TabsTrigger value="paraclinique" className="data-[state=active]:bg-green-100 data-[state=active]:text-slate-900">
            Paraclinique ({examensData.filter((e) => e.type === "paraclinique").length})
          </TabsTrigger>
          <TabsTrigger value="orientation" className="data-[state=active]:bg-purple-100 data-[state=active]:text-slate-900">
            Orientation ({examensData.filter((e) => e.type === "orientation").length})
          </TabsTrigger>
          <TabsTrigger value="evacuation" className="data-[state=active]:bg-red-100 data-[state=active]:text-slate-900">
            Évacuation ({examensData.filter((e) => e.type === "evacuation").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Chargement des examens...</div>
          ) : (
            <div className="grid gap-4">
              {filteredExamens.map((examen) => (
                <Card key={examen.id} className="border-0 medical-shadow hover-lift">
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white">
                            {getTypeIcon(examen.type)}
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-800 dark:text-slate-100">{examen.categorie}</h3>
                            <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400">
                              <span>ID: {examen.id}</span>
                              <span>•</span>
                              <span>{examen.date}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Badge className={getTypeBadge(examen.type)}>
                            {getTypeIcon(examen.type)}
                            <span className="ml-1 capitalize">{examen.type}</span>
                          </Badge>
                          <Badge className={getUrgenceBadge(examen.urgence)}>{examen.urgence}</Badge>
                          <Badge className={getStatutBadge(examen.statut)}>{examen.statut}</Badge>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{examen.patient}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {examen.patientId ? `Patient ID: ${examen.patientId}` : "Patient externe"}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Stethoscope className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{examen.medecin}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">Médecin traitant</div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{examen.date}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">Date d'examen</div>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Diagnostic: </span>
                          <span className="text-sm text-slate-600 dark:text-slate-400">{examen.diagnostic}</span>
                        </div>
                        <div>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Orientation: </span>
                          <span className="text-sm text-slate-600 dark:text-slate-400">{examen.orientation}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleViewDetails(examen)}>
                            <Eye className="w-4 h-4 mr-1" />
                            Voir détails
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleEditExamen(examen)}>
                            <Edit className="w-4 h-4 mr-1" />
                            Modifier
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleDownloadReport(examen)}>
                            <Download className="w-4 h-4 mr-1" />
                            Rapport
                          </Button>
                        </div>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" aria-label={`Actions pour l'examen ${examen.id}`}>
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                            <DropdownMenuItem onClick={() => handleEditExamen(examen)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier l'examen
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDownloadReport(examen)}>
                              <Download className="w-4 h-4 mr-2" />
                              Télécharger rapport
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handlePrintReport(examen)}>
                              <FileText className="w-4 h-4 mr-2" />
                              Imprimer rapport
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteExamen(examen.id)} className="text-red-600">
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {filteredExamens.length === 0 && !isLoading && (
        <Card className="border-0 medical-shadow">
          <CardContent className="p-12 text-center">
            <Stethoscope className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-800 dark:text-slate-100 mb-2">Aucun examen trouvé</h3>
            <p className="text-slate-600 dark:text-slate-400">
              Aucun examen ne correspond à vos critères de recherche.
            </p>
          </CardContent>
        </Card>
      )}

      <ExamenForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitExamen}
        editingExamen={editingExamen}
        patients={patients}
        defaultMedecin={defaultMedecin}
      />

      <ExamenDetailsModal
        examen={selectedExamen}
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        onEdit={handleEditExamen}
        onDelete={handleDeleteExamen}
        onDownloadReport={handleDownloadReport}
        onPrintReport={handlePrintReport}
      />
    </div>
  );
};

export default Examens;
