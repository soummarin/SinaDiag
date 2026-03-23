
import { useState, useEffect } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { 
  Search, 
  UserPlus, 
  Filter, 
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
  Trash2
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
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { toast } from "sonner";
import PatientForm from "@/components/PatientForm";
import PatientFilters from "@/components/PatientFilters";
import PatientDetailsModal from "@/components/PatientDetailsModal";

const Patients = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("tous");
  const [currentPage, setCurrentPage] = useState(1);
  const [isNewPatientDialogOpen, setIsNewPatientDialogOpen] = useState(false);
  const [isEditPatientDialogOpen, setIsEditPatientDialogOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<any>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [filters, setFilters] = useState<any>({});
  const itemsPerPage = 10;

  const [patientsData, setPatientsData] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch("http://localhost:8000/api/patients")
      .then(res => res.json())
      .then(data => {
        setPatientsData(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error("Failed to load patients", err);
        setIsLoading(false);
        toast.error("Erreur: Impossible de contacter le serveur backend");
      });
  }, []);

  // Fonctions de filtrage
  const applyFilters = (data: any[]) => {
    return data.filter(patient => {
      const matchesSearch = patient.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           patient.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           patient.telephone.includes(searchTerm);
      
      const matchesTab = activeTab === "tous" || patient.type === activeTab;
      
      const matchesType = !filters.type || patient.type === filters.type;
      const matchesFaculte = !filters.faculte || patient.faculté === filters.faculte;
      const matchesStatut = !filters.statut || patient.statut === filters.statut;
      const matchesSexe = !filters.sexe || patient.sexe === filters.sexe;
      const matchesAgeMin = !filters.ageMin || patient.age >= filters.ageMin;
      const matchesAgeMax = !filters.ageMax || patient.age <= filters.ageMax;

      return matchesSearch && matchesTab && matchesType && matchesFaculte && 
             matchesStatut && matchesSexe && matchesAgeMin && matchesAgeMax;
    });
  };

  const filteredPatients = applyFilters(patientsData);
  const totalPages = Math.ceil(filteredPatients.length / itemsPerPage);
  const paginatedPatients = filteredPatients.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Handlers
  const handleNewPatient = async (patientData: any) => {
    try {
      const newPatientData = {
        ...patientData,
        derniereConsultation: new Date().toISOString().split('T')[0],
        statut: "Actif"
      };
      const res = await fetch("http://localhost:8000/api/patients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPatientData)
      });
      if (!res.ok) throw new Error("Failed");
      const savedPatient = await res.json();
      setPatientsData(prev => [...prev, savedPatient]);
      setIsNewPatientDialogOpen(false);
      toast.success("Patient créé avec succès!");
    } catch {
      toast.error("Erreur lors de la création du patient");
    }
  };

  const handleEditPatient = async (patientData: any) => {
    try {
      const res = await fetch(`http://localhost:8000/api/patients/${selectedPatient.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patientData)
      });
      if (!res.ok) throw new Error("Failed");
      const updated = await res.json();
      setPatientsData(prev => prev.map(p => p.id === updated.id ? updated : p));
      setIsEditPatientDialogOpen(false);
      setSelectedPatient(null);
      toast.success("Patient modifié avec succès!");
    } catch {
      toast.error("Erreur lors de la modification");
    }
  };

  const handleDeletePatient = async (patientId: string) => {
    try {
      const res = await fetch(`http://localhost:8000/api/patients/${patientId}`, {
        method: "DELETE"
      });
      if (!res.ok) throw new Error("Failed");
      setPatientsData(prev => prev.filter(p => p.id !== patientId));
      setIsDetailsModalOpen(false);
      toast.success("Patient supprimé avec succès!");
    } catch {
      toast.error("Erreur lors de la suppression");
    }
  };

  const handleViewPatient = (patient: any) => {
    setSelectedPatient(patient);
    setIsDetailsModalOpen(true);
  };

  const handleEditPatientModal = (patient: any) => {
    setSelectedPatient(patient);
    setIsDetailsModalOpen(false);
    setIsEditPatientDialogOpen(true);
  };

  const handleScheduleAppointment = (patient: any) => {
    toast.info(`Redirection vers la prise de RDV pour ${patient.nom}`);
    // Ici on redirigerait vers la page de RDV
  };

  const handleViewHistory = (patient: any) => {
    toast.info(`Affichage de l'historique médical de ${patient.nom}`);
    // Ici on afficherait l'historique médical
  };

  const handleExportPatients = () => {
    const csvContent = "data:text/csv;charset=utf-8," + 
      "ID,Nom,Email,Téléphone,Type,Statut\n" +
      filteredPatients.map(p => 
        `${p.id},${p.nom},${p.email},${p.telephone},${p.type},${p.statut}`
      ).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "patients.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Export réalisé avec succès!");
  };

  const getTypeIcon = (type: string) => {
    switch(type) {
      case "etudiant": return <GraduationCap className="w-4 h-4" />;
      case "enseignant": return <Briefcase className="w-4 h-4" />;
      case "ats": return <Users className="w-4 h-4" />;
      default: return <Users className="w-4 h-4" />;
    }
  };

  const getTypeBadge = (type: string) => {
    const colors = {
      "etudiant": "bg-blue-100 text-blue-700",
      "enseignant": "bg-green-100 text-green-700", 
      "ats": "bg-purple-100 text-purple-700"
    };
    return colors[type as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const getStatutBadge = (statut: string) => {
    return statut === "Actif" 
      ? "bg-success-100 text-success-700"
      : "bg-yellow-100 text-yellow-700";
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Dossiers Patients</h1>
            <p className="text-slate-600 dark:text-slate-400">Gestion des dossiers médicaux ({filteredPatients.length} patients)</p>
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
              <PatientForm 
                onSubmit={handleNewPatient}
                onCancel={() => setIsNewPatientDialogOpen(false)}
              />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Search and Filters */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col space-y-4">
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Rechercher par nom, email ou téléphone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <PatientFilters 
              onFilterChange={setFilters}
              activeFilters={filters}
            />
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="tous" className="data-[state=active]:bg-medical-100">
            Tous ({patientsData.length})
          </TabsTrigger>
          <TabsTrigger value="etudiant" className="data-[state=active]:bg-blue-100">
            Étudiants ({patientsData.filter(p => p.type === "etudiant").length})
          </TabsTrigger>
          <TabsTrigger value="enseignant" className="data-[state=active]:bg-green-100">
            Enseignants ({patientsData.filter(p => p.type === "enseignant").length})
          </TabsTrigger>
          <TabsTrigger value="ats" className="data-[state=active]:bg-purple-100">
            ATS ({patientsData.filter(p => p.type === "ats").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          <div className="grid gap-4">
            {isLoading ? (
              <div className="p-8 text-center text-slate-500 dark:text-slate-400">Chargement des patients...</div>
            ) : paginatedPatients.map((patient) => (
              <Card key={patient.id} className="bg-white dark:bg-slate-900 border-0 medical-shadow hover-lift">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-12 h-12 rounded-full bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white font-bold">
                        {patient.nom.split(' ').map(n => n[0]).join('')}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <h3 className="font-semibold text-slate-800 dark:text-slate-100">{patient.nom} {patient.prenom}</h3>
                          <Badge className={getTypeBadge(patient.type)}>
                            {getTypeIcon(patient.type)}
                            <span className="ml-1 capitalize">{patient.type}</span>
                          </Badge>
                          <Badge className={getStatutBadge(patient.statut)}>
                            <Activity className="w-3 h-3 mr-1" />
                            {patient.statut}
                          </Badge>
                        </div>
                        <div className="flex items-center space-x-4 text-sm text-slate-600 dark:text-slate-400">
                          <span>ID: {patient.id}</span>
                          <span>•</span>
                          <span>Âge: {patient.age} ans</span>
                          <span>•</span>
                          <span>Dernière consultation: {patient.derniereConsultation}</span>
                        </div>
                        {patient.type === "étudiant" && (
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            {patient.faculté} - {patient.niveau}
                          </div>
                        )}
                        {patient.type === "enseignant" && (
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            {patient.département} - {patient.grade}
                          </div>
                        )}
                        {patient.type === "ats" && (
                          <div className="text-sm text-slate-500 dark:text-slate-400">
                            {patient.service} - {patient.poste}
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
                          <Button variant="ghost" size="sm">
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
                          <DropdownMenuItem>
                            <Download className="w-4 h-4 mr-2" />
                            Exporter dossier
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6">
              <Pagination>
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious 
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      className={currentPage === 1 ? "pointer-events-none opacity-50" : "cursor-pointer"}
                    />
                  </PaginationItem>
                  {[...Array(totalPages)].map((_, i) => (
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
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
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
            <p className="text-slate-600 dark:text-slate-400">Aucun patient ne correspond à vos critères de recherche.</p>
          </CardContent>
        </Card>
      )}

      {/* Edit Patient Dialog */}
      <Dialog open={isEditPatientDialogOpen} onOpenChange={setIsEditPatientDialogOpen}>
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
              isEditing={true}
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
    </div>
  );
};

export default Patients;
