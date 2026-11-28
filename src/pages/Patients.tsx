import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  Search,
  UserPlus,
  MoreVertical,
  Eye,
  Edit,
  Users,
  GraduationCap,
  Briefcase,
  Activity,
  Download,
  FileText,
  CalendarPlus,
  Stethoscope,
  Pill,
  BrainCircuit,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { toast } from "sonner";
import PatientForm, { type PatientFormValues } from "@/components/PatientForm";
import PatientFilters from "@/components/PatientFilters";
import PatientDetailsModal from "@/components/PatientDetailsModal";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError, downloadCsv, downloadTextFile } from "@/lib/api";
import type { Patient, PatientDossier, PatientFilterCriteria } from "@/types/medical";

function normalizePatientType(type?: string): string {
  const t = (type || "").toLowerCase();
  return t === "étudiant" ? "etudiant" : t;
}

const Patients = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("tous");
  const [currentPage, setCurrentPage] = useState(1);
  const [isNewPatientDialogOpen, setIsNewPatientDialogOpen] = useState(false);
  const [isEditPatientDialogOpen, setIsEditPatientDialogOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isDossierModalOpen, setIsDossierModalOpen] = useState(false);
  const [dossierData, setDossierData] = useState<PatientDossier | null>(null);
  const [isDossierLoading, setIsDossierLoading] = useState(false);
  const [filters, setFilters] = useState<PatientFilterCriteria>({});
  const itemsPerPage = 10;

  const [patientsData, setPatientsData] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadPatients = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const data = await apiFetch<Patient[]>(`/api/patients?doctor_id=${encodeURIComponent(user.id)}`);
      setPatientsData(data);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de contacter le serveur backend.";
      toast.error("Erreur de chargement", { description: msg });
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, activeTab, filters]);

  const applyFilters = (data: Patient[]) => {
    const q = searchTerm.toLowerCase().trim();
    return data.filter((patient) => {
      const fullName = `${patient.nom || ""} ${patient.prenom || ""}`.toLowerCase();
      const matchesSearch =
        !q ||
        fullName.includes(q) ||
        (patient.email || "").toLowerCase().includes(q) ||
        (patient.telephone || "").includes(searchTerm.trim()) ||
        (patient.id || "").toLowerCase().includes(q);

      const pType = normalizePatientType(patient.type);
      const matchesTab = activeTab === "tous" || pType === activeTab;

      const matchesType = !filters.type || pType === normalizePatientType(filters.type);
      const patientFaculte = (patient.faculte || patient.faculté || "").toLowerCase();
      const matchesFaculte = !filters.faculte || patientFaculte === filters.faculte.toLowerCase();
      const matchesNiveau = !filters.niveau || (patient.niveau || "").toLowerCase() === filters.niveau.toLowerCase();
      const matchesStatut = !filters.statut || patient.statut === filters.statut;
      const matchesSexe = !filters.sexe || (patient.sexe || "").toLowerCase() === filters.sexe.toLowerCase();
      const matchesAgeMin =
        filters.ageMin === undefined || (patient.age !== null && patient.age !== undefined && patient.age >= filters.ageMin);
      const matchesAgeMax =
        filters.ageMax === undefined || (patient.age !== null && patient.age !== undefined && patient.age <= filters.ageMax);

      let matchesDateMin = true;
      let matchesDateMax = true;
      if (filters.dateDebutConsultation && patient.derniereConsultation) {
        const d = new Date(patient.derniereConsultation);
        if (!Number.isNaN(d.getTime())) {
          matchesDateMin = d >= filters.dateDebutConsultation;
        }
      }
      if (filters.dateFinConsultation && patient.derniereConsultation) {
        const d = new Date(patient.derniereConsultation);
        if (!Number.isNaN(d.getTime())) {
          matchesDateMax = d <= filters.dateFinConsultation;
        }
      }

      return (
        matchesSearch &&
        matchesTab &&
        matchesType &&
        matchesFaculte &&
        matchesNiveau &&
        matchesStatut &&
        matchesSexe &&
        matchesAgeMin &&
        matchesAgeMax &&
        matchesDateMin &&
        matchesDateMax
      );
    });
  };

  const filteredPatients = applyFilters(patientsData);
  const totalPages = Math.ceil(filteredPatients.length / itemsPerPage);
  const paginatedPatients = filteredPatients.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const handleNewPatient = async (patientData: PatientFormValues) => {
    try {
      const savedPatient = await apiFetch<Patient>("/api/patients", {
        method: "POST",
        body: {
          ...patientData,
          derniereConsultation: new Date().toISOString().split("T")[0],
          doctor_id: user?.id,
        },
      });
      setPatientsData((prev) => [savedPatient, ...prev]);
      setIsNewPatientDialogOpen(false);
      toast.success("Patient créé avec succès !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur lors de la création du patient.";
      toast.error(msg);
    }
  };

  const handleEditPatient = async (patientData: PatientFormValues) => {
    if (!selectedPatient) return;
    try {
      const updated = await apiFetch<Patient>(`/api/patients/${selectedPatient.id}`, {
        method: "PUT",
        body: patientData,
      });
      setPatientsData((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setIsEditPatientDialogOpen(false);
      setSelectedPatient(null);
      toast.success("Patient modifié avec succès !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur lors de la modification.";
      toast.error(msg);
    }
  };

  const handleDeletePatient = async (patientId: string) => {
    try {
      await apiFetch(`/api/patients/${patientId}`, { method: "DELETE" });
      setPatientsData((prev) => prev.filter((p) => p.id !== patientId));
      setIsDetailsModalOpen(false);
      setSelectedPatient(null);
      toast.success("Patient supprimé avec succès !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur lors de la suppression.";
      toast.error(msg);
    }
  };

  const handleViewPatient = (patient: Patient) => {
    setSelectedPatient(patient);
    setIsDetailsModalOpen(true);
  };

  const handleEditPatientModal = (patient: Patient) => {
    setSelectedPatient(patient);
    setIsDetailsModalOpen(false);
    setIsEditPatientDialogOpen(true);
  };

  const handleScheduleAppointment = (patient: Patient) => {
    setIsDetailsModalOpen(false);
    navigate("/rendez-vous", { state: { prefillPatient: patient } });
  };

  const handleViewHistory = async (patient: Patient) => {
    setSelectedPatient(patient);
    setIsDetailsModalOpen(false);
    setIsDossierModalOpen(true);
    setIsDossierLoading(true);
    try {
      const dossier = await apiFetch<PatientDossier>(`/api/patients/${patient.id}/dossier`);
      setDossierData(dossier);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de charger l'historique médical.";
      toast.error(msg);
      setDossierData(null);
    } finally {
      setIsDossierLoading(false);
    }
  };

  const handleExportPatients = () => {
    downloadCsv(
      "patients_sinadiag.csv",
      ["ID", "Nom", "Prénom", "Âge", "Type", "Statut", "Email", "Téléphone", "Dernière Consultation"],
      filteredPatients.map((p) => [
        p.id,
        p.nom,
        p.prenom || "",
        p.age ?? "",
        p.type,
        p.statut,
        p.email || "",
        p.telephone || "",
        p.derniereConsultation || "",
      ])
    );
    toast.success("Export CSV téléchargé !");
  };

  const handleExportSingleDossier = async (patient: Patient) => {
    try {
      const dossier = await apiFetch<PatientDossier>(`/api/patients/${patient.id}/dossier`);
      downloadTextFile(
        `dossier_${patient.id}.json`,
        JSON.stringify(dossier, null, 2),
        "application/json;charset=utf-8"
      );
      toast.success(`Dossier ${patient.id} exporté !`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur lors de l'export du dossier.";
      toast.error(msg);
    }
  };

  const getTypeIcon = (type: string) => {
    const t = normalizePatientType(type);
    if (t === "etudiant") return <GraduationCap className="w-4 h-4" />;
    if (t === "enseignant") return <Briefcase className="w-4 h-4" />;
    return <Users className="w-4 h-4" />;
  };

  const getTypeBadge = (type: string) => {
    const t = normalizePatientType(type);
    if (t === "etudiant") return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300";
    if (t === "enseignant") return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
    if (t === "ats") return "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300";
    return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const getStatutBadge = (statut: string) => {
    return statut === "Actif"
      ? "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300"
      : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300";
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Dossiers Patients</h1>
            <p className="text-slate-600 dark:text-slate-400">
              Gestion des dossiers médicaux ({filteredPatients.length} patient{filteredPatients.length > 1 ? "s" : ""})
            </p>
          </div>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" onClick={handleExportPatients}>
            <Download className="w-4 h-4 mr-2" />
            Exporter
          </Button>
          <Dialog open={isNewPatientDialogOpen} onOpenChange={setIsNewPatientDialogOpen}>
            <DialogTrigger asChild>
              <Button className="medical-gradient hover:opacity-90">
                <UserPlus className="w-4 h-4 mr-2" />
                Nouveau Patient
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
              <DialogHeader>
                <DialogTitle>Nouveau Patient</DialogTitle>
              </DialogHeader>
              <PatientForm onSubmit={handleNewPatient} onCancel={() => setIsNewPatientDialogOpen(false)} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search and Filters */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col space-y-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par nom, ID, email ou téléphone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <PatientFilters onFilterChange={setFilters} activeFilters={filters} />
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="tous" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Tous ({patientsData.length})
          </TabsTrigger>
          <TabsTrigger value="etudiant" className="data-[state=active]:bg-blue-100 data-[state=active]:text-slate-900">
            Étudiants ({patientsData.filter((p) => normalizePatientType(p.type) === "etudiant").length})
          </TabsTrigger>
          <TabsTrigger value="enseignant" className="data-[state=active]:bg-green-100 data-[state=active]:text-slate-900">
            Enseignants ({patientsData.filter((p) => normalizePatientType(p.type) === "enseignant").length})
          </TabsTrigger>
          <TabsTrigger value="ats" className="data-[state=active]:bg-purple-100 data-[state=active]:text-slate-900">
            ATS ({patientsData.filter((p) => normalizePatientType(p.type) === "ats").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          <div className="grid gap-4">
            {isLoading ? (
              <div className="p-8 text-center text-slate-500 dark:text-slate-400">Chargement des patients...</div>
            ) : (
              paginatedPatients.map((patient) => {
                const pType = normalizePatientType(patient.type);
                const faculte = patient.faculte || patient.faculté;
                const departement = patient.departement || patient.département;
                const initials = `${(patient.nom || "P")[0] || ""}${(patient.prenom || "")[0] || ""}`.toUpperCase();

                return (
                  <Card key={patient.id} className="bg-white dark:bg-slate-900 border-0 medical-shadow hover-lift">
                    <CardContent className="p-6">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white font-bold shrink-0">
                            {initials}
                          </div>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-semibold text-slate-800 dark:text-slate-100">
                                {patient.nom} {patient.prenom}
                              </h3>
                              <Badge className={getTypeBadge(patient.type)}>
                                {getTypeIcon(patient.type)}
                                <span className="ml-1 capitalize">{pType}</span>
                              </Badge>
                              <Badge className={getStatutBadge(patient.statut)}>
                                <Activity className="w-3 h-3 mr-1" />
                                {patient.statut}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
                              <span>ID: {patient.id}</span>
                              <span>•</span>
                              <span>Âge: {patient.age != null ? `${patient.age} ans` : "—"}</span>
                              <span>•</span>
                              <span>Dernière consultation: {patient.derniereConsultation || "Aucune"}</span>
                            </div>
                            {pType === "etudiant" && (faculte || patient.niveau) && (
                              <div className="text-sm text-slate-500 dark:text-slate-400">
                                {faculte} {patient.niveau ? `- ${patient.niveau}` : ""}
                              </div>
                            )}
                            {pType === "enseignant" && (departement || patient.grade) && (
                              <div className="text-sm text-slate-500 dark:text-slate-400">
                                {departement} {patient.grade ? `- ${patient.grade}` : ""}
                              </div>
                            )}
                            {pType === "ats" && (patient.service || patient.poste) && (
                              <div className="text-sm text-slate-500 dark:text-slate-400">
                                {patient.service} {patient.poste ? `- ${patient.poste}` : ""}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Button variant="outline" size="sm" onClick={() => handleViewPatient(patient)}>
                            <Eye className="w-4 h-4 mr-1" />
                            Voir
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleEditPatientModal(patient)}>
                            <Edit className="w-4 h-4 mr-1" />
                            Modifier
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" aria-label={`Actions pour ${patient.nom}`}>
                                <MoreVertical className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => handleViewHistory(patient)}>
                                <FileText className="w-4 h-4 mr-2" />
                                Historique médical
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleScheduleAppointment(patient)}>
                                <CalendarPlus className="w-4 h-4 mr-2" />
                                Programmer RDV
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleExportSingleDossier(patient)}>
                                <Download className="w-4 h-4 mr-2" />
                                Exporter dossier
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                      className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                  {Array.from({ length: totalPages }).map((_, i) => (
                    <PaginationItem key={i}>
                      <PaginationLink
                        onClick={() => setCurrentPage(i + 1)}
                        isActive={currentPage === i + 1}
                        className="cursor-pointer"
                      >
                        {i + 1}
                      </PaginationLink>
                    </PaginationItem>
                  ))}
                  <PaginationItem>
                    <PaginationNext
                      onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                      className={currentPage === totalPages ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {filteredPatients.length === 0 && !isLoading && (
        <Card className="bg-white dark:bg-slate-900 border-0 medical-shadow">
          <CardContent className="p-12 text-center">
            <Users className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-800 dark:text-slate-100 mb-2">Aucun patient trouvé</h3>
            <p className="text-slate-600 dark:text-slate-400">
              Aucun patient ne correspond à vos critères de recherche.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Edit Patient Dialog */}
      <Dialog
        open={isEditPatientDialogOpen}
        onOpenChange={(open) => {
          setIsEditPatientDialogOpen(open);
          if (!open) setSelectedPatient(null);
        }}
      >
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle>Modifier Patient</DialogTitle>
          </DialogHeader>
          {selectedPatient && (
            <PatientForm
              onSubmit={handleEditPatient}
              onCancel={() => {
                setIsEditPatientDialogOpen(false);
                setSelectedPatient(null);
              }}
              initialData={selectedPatient}
              isEditing
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Patient Details Modal */}
      <PatientDetailsModal
        patient={selectedPatient}
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedPatient(null);
        }}
        onEdit={handleEditPatientModal}
        onDelete={handleDeletePatient}
        onScheduleAppointment={handleScheduleAppointment}
        onViewHistory={handleViewHistory}
      />

      {/* Patient Medical History / Dossier Modal */}
      <Dialog
        open={isDossierModalOpen}
        onOpenChange={(open) => {
          setIsDossierModalOpen(open);
          if (!open) setDossierData(null);
        }}
      >
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span>
                Historique médical — {selectedPatient?.nom} {selectedPatient?.prenom}
              </span>
              {selectedPatient && (
                <Button variant="outline" size="sm" onClick={() => handleExportSingleDossier(selectedPatient)}>
                  <Download className="w-4 h-4 mr-1" />
                  Exporter
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>
          {isDossierLoading ? (
            <div className="py-12 text-center text-muted-foreground">Chargement du dossier médical...</div>
          ) : dossierData ? (
            <div className="space-y-6">
              <div>
                <h4 className="font-semibold flex items-center gap-2 mb-2">
                  <BrainCircuit className="w-4 h-4 text-medical-600" />
                  Consultations IA ({dossierData.consultations.length})
                </h4>
                {dossierData.consultations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune consultation enregistrée.</p>
                ) : (
                  <div className="space-y-2">
                    {dossierData.consultations.map((c) => (
                      <div key={c.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm">
                        <div className="flex justify-between font-medium">
                          <span>{c.predicted_disease}</span>
                          <span className="text-medical-600">{c.confidence}%</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {new Date(c.date).toLocaleDateString("fr-FR")} · {c.symptoms.length} symptôme(s)
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold flex items-center gap-2 mb-2">
                  <Stethoscope className="w-4 h-4 text-emerald-600" />
                  Examens ({dossierData.examens.length})
                </h4>
                {dossierData.examens.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun examen enregistré.</p>
                ) : (
                  <div className="space-y-2">
                    {dossierData.examens.map((ex) => (
                      <div key={ex.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm">
                        <div className="flex justify-between font-medium">
                          <span>{ex.categorie}</span>
                          <Badge variant="outline">{ex.statut}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {ex.date} · {ex.diagnostic}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-semibold flex items-center gap-2 mb-2">
                  <Pill className="w-4 h-4 text-purple-600" />
                  Ordonnances ({dossierData.ordonnances.length})
                </h4>
                {dossierData.ordonnances.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucune ordonnance enregistrée.</p>
                ) : (
                  <div className="space-y-2">
                    {dossierData.ordonnances.map((ord) => (
                      <div key={ord.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 text-sm">
                        <div className="flex justify-between font-medium">
                          <span>Ordonnance {ord.id}</span>
                          <Badge variant="outline">{ord.statut}</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {ord.date} · {ord.medicaments.map((m) => m.nom).join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Patients;
