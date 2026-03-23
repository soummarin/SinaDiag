import { useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Trash2
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ExamenForm from "@/components/ExamenForm";
import ExamenDetailsModal from "@/components/ExamenDetailsModal";
import { useToast } from "@/hooks/use-toast";

const Examens = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("tous");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedExamen, setSelectedExamen] = useState(null);
  const [editingExamen, setEditingExamen] = useState(null);
  const { toast } = useToast();

  const examensData = [
    {
      id: "EX001",
      patient: "Sarah Martin",
      patientId: "P001",
      type: "clinique",
      categorie: "Consultation générale",
      date: "2024-06-05",
      medecin: "Dr. Hassan Alami",
      statut: "Terminé",
      diagnostic: "Fatigue chronique - Surveillance recommandée",
      orientation: "Repos, vitamines",
      urgence: "Normal"
    },
    {
      id: "EX002",
      patient: "Prof. Ahmed Ben Ali", 
      patientId: "P002",
      type: "paraclinique",
      categorie: "Analyse sanguine",
      date: "2024-06-03",
      medecin: "Dr. Fatima Zarrouk",
      statut: "Résultats disponibles",
      diagnostic: "Cholestérol légèrement élevé",
      orientation: "Régime alimentaire adapté",
      urgence: "Normal"
    },
    {
      id: "EX003",
      patient: "Karim Hassani",
      patientId: "P004", 
      type: "orientation",
      categorie: "Spécialiste cardiologue",
      date: "2024-05-28",
      medecin: "Dr. Hassan Alami",
      statut: "En attente",
      diagnostic: "Palpitations - Avis spécialisé requis",
      orientation: "Consultation cardiologie",
      urgence: "Urgent"
    },
    {
      id: "EX004",
      patient: "Fatima Zahra Idrissi",
      patientId: "P003",
      type: "evacuation", 
      categorie: "Urgence hospitalière",
      date: "2024-06-01",
      medecin: "Dr. Said Benjelloun",
      statut: "Évacué",
      diagnostic: "Crise d'hypertension",
      orientation: "CHU Hassan II - Cardiologie",
      urgence: "Critique"
    },
    {
      id: "EX005",
      patient: "Dr. Nadia Bennani",
      patientId: "P005",
      type: "clinique",
      categorie: "Bilan de santé",
      date: "2024-05-25", 
      medecin: "Dr. Rachid Tahiri",
      statut: "Terminé",
      diagnostic: "Bilan normal - Suivi préventif",
      orientation: "Contrôle annuel",
      urgence: "Normal"
    }
  ];

  const filteredExamens = examensData.filter(examen => {
    const matchesSearch = examen.patient.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         examen.diagnostic.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         examen.medecin.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTab = activeTab === "tous" || examen.type === activeTab;
    return matchesSearch && matchesTab;
  });

  const getTypeIcon = (type: string) => {
    switch(type) {
      case "clinique": return <Stethoscope className="w-4 h-4" />;
      case "paraclinique": return <TestTube className="w-4 h-4" />;
      case "orientation": return <Brain className="w-4 h-4" />;
      case "evacuation": return <Heart className="w-4 h-4" />;
      default: return <Activity className="w-4 h-4" />;
    }
  };

  const getTypeBadge = (type: string) => {
    const colors = {
      "clinique": "bg-blue-100 text-blue-700",
      "paraclinique": "bg-green-100 text-green-700", 
      "orientation": "bg-purple-100 text-purple-700",
      "evacuation": "bg-red-100 text-red-700"
    };
    return colors[type as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const getStatutBadge = (statut: string) => {
    const colors = {
      "Terminé": "bg-success-100 text-success-700",
      "En attente": "bg-yellow-100 text-yellow-700",
      "Résultats disponibles": "bg-medical-100 text-medical-700",
      "Évacué": "bg-red-100 text-red-700"
    };
    return colors[statut as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const getUrgenceBadge = (urgence: string) => {
    const colors = {
      "Normal": "bg-success-100 text-success-700",
      "Urgent": "bg-yellow-100 text-yellow-700",
      "Critique": "bg-red-100 text-red-700"
    };
    return colors[urgence as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const handleNewExamen = () => {
    setEditingExamen(null);
    setIsFormOpen(true);
  };

  const handleEditExamen = (examen: any) => {
    setEditingExamen(examen);
    setIsFormOpen(true);
  };

  const handleViewDetails = (examen: any) => {
    setSelectedExamen(examen);
    setIsDetailsOpen(true);
  };

  const handleDeleteExamen = (examenId: string) => {
    toast({
      title: "Examen supprimé",
      description: `L'examen ${examenId} a été supprimé avec succès.`,
    });
  };

  const handleSubmitExamen = (examenData: any) => {
    toast({
      title: editingExamen ? "Examen modifié" : "Examen créé",
      description: editingExamen 
        ? `L'examen ${examenData.id} a été modifié avec succès.`
        : `Nouvel examen ${examenData.id} créé avec succès.`,
    });
  };

  const handleDownloadReport = (examen: any) => {
    toast({
      title: "Rapport téléchargé",
      description: `Le rapport de l'examen ${examen.id} a été téléchargé.`,
    });
  };

  const handlePrintReport = (examen: any) => {
    toast({
      title: "Rapport imprimé",
      description: `Le rapport de l'examen ${examen.id} a été envoyé à l'imprimante.`,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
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
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par patient, diagnostic ou médecin..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button variant="outline" className="md:w-auto">
              <Filter className="w-4 h-4 mr-2" />
              Filtres
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="tous" className="data-[state=active]:bg-medical-100">
            Tous ({examensData.length})
          </TabsTrigger>
          <TabsTrigger value="clinique" className="data-[state=active]:bg-blue-100">
            Clinique ({examensData.filter(e => e.type === "clinique").length})
          </TabsTrigger>
          <TabsTrigger value="paraclinique" className="data-[state=active]:bg-green-100">
            Paraclinique ({examensData.filter(e => e.type === "paraclinique").length})
          </TabsTrigger>
          <TabsTrigger value="orientation" className="data-[state=active]:bg-purple-100">
            Orientation ({examensData.filter(e => e.type === "orientation").length})
          </TabsTrigger>
          <TabsTrigger value="evacuation" className="data-[state=active]:bg-red-100">
            Évacuation ({examensData.filter(e => e.type === "evacuation").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          <div className="grid gap-4">
            {filteredExamens.map((examen) => (
              <Card key={examen.id} className="border-0 medical-shadow hover-lift">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between">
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
                      
                      <div className="flex items-center space-x-2">
                        <Badge className={getTypeBadge(examen.type)}>
                          {getTypeIcon(examen.type)}
                          <span className="ml-1 capitalize">{examen.type}</span>
                        </Badge>
                        <Badge className={getUrgenceBadge(examen.urgence)}>
                          {examen.urgence}
                        </Badge>
                        <Badge className={getStatutBadge(examen.statut)}>
                          {examen.statut}
                        </Badge>
                      </div>
                    </div>

                    {/* Patient Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <div>
                          <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{examen.patient}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Patient ID: {examen.patientId}</div>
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

                    {/* Diagnostic & Orientation */}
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

                    {/* Actions */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                      <div className="flex items-center space-x-2">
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
                          <Button variant="ghost" size="sm">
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
                          <DropdownMenuItem 
                            onClick={() => handleDeleteExamen(examen.id)}
                            className="text-red-600"
                          >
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
        </TabsContent>
      </Tabs>

      {filteredExamens.length === 0 && (
        <Card className="border-0 medical-shadow">
          <CardContent className="p-12 text-center">
            <Stethoscope className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-800 dark:text-slate-100 mb-2">Aucun examen trouvé  jv </h3>
            <p className="text-slate-600 dark:text-slate-400">Aucun examen ne correspond à vos critères de recherche.</p>
          </CardContent>
        </Card>
      )}

      {/* Modals */}
      <ExamenForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitExamen}
        editingExamen={editingExamen}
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
