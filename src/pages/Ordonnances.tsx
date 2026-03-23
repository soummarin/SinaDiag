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
  Pill,
  User,
  Calendar,
  Clock,
  FileText,
  Printer,
  Send,
  Edit,
  Trash2
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import OrdonnanceForm from "@/components/OrdonnanceForm";
import OrdonnanceDetailsModal from "@/components/OrdonnanceDetailsModal";
import { useToast } from "@/hooks/use-toast";

const Ordonnances = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("toutes");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedOrdonnance, setSelectedOrdonnance] = useState(null);
  const [editingOrdonnance, setEditingOrdonnance] = useState(null);
  const { toast } = useToast();

  const ordonnancesData = [
    {
      id: "ORD001",
      patient: "Sarah Martin",
      patientId: "P001",
      medecin: "Dr. Hassan Alami",
      date: "2024-06-05",
      statut: "Active",
      duree: "7 jours",
      medicaments: [
        { nom: "Paracétamol 500mg", posologie: "1 cp x 3/jour", duree: "7 jours" },
        { nom: "Vitamine D 1000UI", posologie: "1 cp/jour", duree: "30 jours" }
      ],
      diagnostic: "Fatigue chronique",
      instructions: "À prendre pendant les repas"
    },
    {
      id: "ORD002",
      patient: "Prof. Ahmed Ben Ali",
      patientId: "P002", 
      medecin: "Dr. Fatima Zarrouk",
      date: "2024-06-03",
      statut: "Terminée",
      duree: "30 jours",
      medicaments: [
        { nom: "Atorvastatine 20mg", posologie: "1 cp le soir", duree: "30 jours" },
        { nom: "Oméga 3", posologie: "1 capsule x 2/jour", duree: "30 jours" }
      ],
      diagnostic: "Hypercholestérolémie",
      instructions: "Régime alimentaire pauvre en graisses saturées"
    },
    {
      id: "ORD003",
      patient: "Fatima Zahra Idrissi",
      patientId: "P003",
      medecin: "Dr. Said Benjelloun", 
      date: "2024-06-01",
      statut: "Urgente",
      duree: "14 jours",
      medicaments: [
        { nom: "Amlodipine 5mg", posologie: "1 cp le matin", duree: "14 jours" },
        { nom: "Aspirine 75mg", posologie: "1 cp/jour", duree: "Long terme" }
      ],
      diagnostic: "Hypertension artérielle",
      instructions: "Surveillance tensionnelle quotidienne"
    },
    {
      id: "ORD004",
      patient: "Karim Hassani",
      patientId: "P004",
      medecin: "Dr. Hassan Alami",
      date: "2024-05-28",
      statut: "En attente",
      duree: "5 jours",
      medicaments: [
        { nom: "Magnésium 300mg", posologie: "1 cp x 2/jour", duree: "5 jours" },
        { nom: "Propranolol 40mg", posologie: "1/2 cp si palpitations", duree: "SOS" }
      ],
      diagnostic: "Palpitations - Stress",
      instructions: "Éviter café et thé, techniques de relaxation"
    },
    {
      id: "ORD005",
      patient: "Dr. Nadia Bennani",
      patientId: "P005",
      medecin: "Dr. Rachid Tahiri",
      date: "2024-05-25",
      statut: "Active", 
      duree: "90 jours",
      medicaments: [
        { nom: "Multivitamines", posologie: "1 cp/jour", duree: "90 jours" },
        { nom: "Calcium + Vit D", posologie: "1 cp x 2/jour", duree: "90 jours" }
      ],
      diagnostic: "Supplémentation préventive",
      instructions: "Bilan de contrôle dans 3 mois"
    }
  ];

  const filteredOrdonnances = ordonnancesData.filter(ordonnance => {
    const matchesSearch = ordonnance.patient.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         ordonnance.diagnostic.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         ordonnance.medicaments.some(med => med.nom.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesTab = activeTab === "toutes" || 
                      (activeTab === "actives" && ordonnance.statut === "Active") ||
                      (activeTab === "terminees" && ordonnance.statut === "Terminée") ||
                      (activeTab === "urgentes" && ordonnance.statut === "Urgente");
    return matchesSearch && matchesTab;
  });

  const getStatutBadge = (statut: string) => {
    const colors = {
      "Active": "bg-success-100 text-success-700",
      "Terminée": "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200",
      "Urgente": "bg-red-100 text-red-700",
      "En attente": "bg-yellow-100 text-yellow-700"
    };
    return colors[statut as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const handleNewOrdonnance = () => {
    setEditingOrdonnance(null);
    setIsFormOpen(true);
  };

  const handleEditOrdonnance = (ordonnance: any) => {
    setEditingOrdonnance(ordonnance);
    setIsFormOpen(true);
  };

  const handleViewDetails = (ordonnance: any) => {
    setSelectedOrdonnance(ordonnance);
    setIsDetailsOpen(true);
  };

  const handleDeleteOrdonnance = (ordonnanceId: string) => {
    toast({
      title: "Ordonnance supprimée",
      description: `L'ordonnance ${ordonnanceId} a été supprimée avec succès.`,
    });
  };

  const handleSubmitOrdonnance = (ordonnanceData: any) => {
    toast({
      title: editingOrdonnance ? "Ordonnance modifiée" : "Ordonnance créée",
      description: editingOrdonnance 
        ? `L'ordonnance ${ordonnanceData.id} a été modifiée avec succès.`
        : `Nouvelle ordonnance ${ordonnanceData.id} créée avec succès.`,
    });
  };

  const handlePrintOrdonnance = (ordonnance: any) => {
    toast({
      title: "Ordonnance imprimée",
      description: `L'ordonnance ${ordonnance.id} a été envoyée à l'imprimante.`,
    });
  };

  const handleSendOrdonnance = (ordonnance: any) => {
    toast({
      title: "Ordonnance envoyée",
      description: `L'ordonnance ${ordonnance.id} a été envoyée au patient.`,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Ordonnances</h1>
            <p className="text-slate-600 dark:text-slate-400">Nomenclature des médicaments et prescriptions</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={handleNewOrdonnance}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle Ordonnance
        </Button>
      </div>

      {/* Search and Filters */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par patient, diagnostic ou médicament..."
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
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="toutes" className="data-[state=active]:bg-medical-100">
            Toutes ({ordonnancesData.length})
          </TabsTrigger>
          <TabsTrigger value="actives" className="data-[state=active]:bg-success-100">
            Actives ({ordonnancesData.filter(o => o.statut === "Active").length})
          </TabsTrigger>
          <TabsTrigger value="urgentes" className="data-[state=active]:bg-red-100">
            Urgentes ({ordonnancesData.filter(o => o.statut === "Urgente").length})
          </TabsTrigger>
          <TabsTrigger value="terminees" className="data-[state=active]:bg-slate-100 dark:bg-slate-800">
            Terminées ({ordonnancesData.filter(o => o.statut === "Terminée").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          <div className="grid gap-4">
            {filteredOrdonnances.map((ordonnance) => (
              <Card key={ordonnance.id} className="border-0 medical-shadow hover-lift">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    {/* Header */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white">
                          <Pill className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-slate-800 dark:text-slate-100">Ordonnance {ordonnance.id}</h3>
                          <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400">
                            <span>{ordonnance.date}</span>
                            <span>•</span>
                            <span>Durée: {ordonnance.duree}</span>
                          </div>
                        </div>
                      </div>
                      
                      <Badge className={getStatutBadge(ordonnance.statut)}>
                        {ordonnance.statut}
                      </Badge>
                    </div>

                    {/* Patient & Médecin Info */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                      <div className="flex items-center space-x-2">
                        <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <div>
                          <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{ordonnance.patient}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">ID: {ordonnance.patientId}</div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                        <div>
                          <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{ordonnance.medecin}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">Médecin prescripteur</div>
                        </div>
                      </div>
                    </div>

                    {/* Diagnostic */}
                    <div className="p-3 bg-medical-50 rounded-lg">
                      <div className="text-sm font-medium text-medical-700 mb-1">Diagnostic</div>
                      <div className="text-sm text-slate-700 dark:text-slate-200">{ordonnance.diagnostic}</div>
                    </div>

                    {/* Médicaments */}
                    <div className="space-y-2">
                      <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Médicaments prescrits:</div>
                      <div className="space-y-2">
                        {ordonnance.medicaments.map((med, index) => (
                          <div key={index} className="flex items-center justify-between p-3 border border-slate-200 dark:border-slate-700 rounded-lg">
                            <div className="space-y-1">
                              <div className="font-medium text-slate-800 dark:text-slate-100">{med.nom}</div>
                              <div className="text-sm text-slate-600 dark:text-slate-400">{med.posologie}</div>
                            </div>
                            <div className="text-right">
                              <Badge variant="outline" className="text-xs">
                                {med.duree}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Instructions */}
                    <div className="p-3 bg-yellow-50 rounded-lg border-l-4 border-yellow-400">
                      <div className="text-sm font-medium text-yellow-800 mb-1">Instructions spéciales</div>
                      <div className="text-sm text-yellow-700">{ordonnance.instructions}</div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                      <div className="flex items-center space-x-2">
                        <Button variant="outline" size="sm" onClick={() => handleViewDetails(ordonnance)}>
                          <Eye className="w-4 h-4 mr-1" />
                          Voir détails
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleEditOrdonnance(ordonnance)}>
                          <Edit className="w-4 h-4 mr-1" />
                          Modifier
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handlePrintOrdonnance(ordonnance)}>
                          <Printer className="w-4 h-4 mr-1" />
                          Imprimer
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleSendOrdonnance(ordonnance)}>
                          <Send className="w-4 h-4 mr-1" />
                          Envoyer
                        </Button>
                      </div>
                      
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="sm">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                          <DropdownMenuItem onClick={() => handleEditOrdonnance(ordonnance)}>
                            <Edit className="w-4 h-4 mr-2" />
                            Modifier
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handlePrintOrdonnance(ordonnance)}>
                            <Printer className="w-4 h-4 mr-2" />
                            Imprimer
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleSendOrdonnance(ordonnance)}>
                            <Send className="w-4 h-4 mr-2" />
                            Envoyer patient
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Calendar className="w-4 h-4 mr-2" />
                            Renouveler
                          </DropdownMenuItem>
                          <DropdownMenuItem>
                            <Download className="w-4 h-4 mr-2" />
                            Exporter PDF
                          </DropdownMenuItem>
                          <DropdownMenuItem 
                            onClick={() => handleDeleteOrdonnance(ordonnance.id)}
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

      {filteredOrdonnances.length === 0 && (
        <Card className="border-0 medical-shadow">
          <CardContent className="p-12 text-center">
            <Pill className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-800 dark:text-slate-100 mb-2">Aucune ordonnance trouvée</h3>
            <p className="text-slate-600 dark:text-slate-400">Aucune ordonnance ne correspond à vos critères de recherche.</p>
          </CardContent>
        </Card>
      )}

      {/* Modals */}
      <OrdonnanceForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitOrdonnance}
        editingOrdonnance={editingOrdonnance}
      />

      <OrdonnanceDetailsModal
        ordonnance={selectedOrdonnance}
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        onEdit={handleEditOrdonnance}
        onDelete={handleDeleteOrdonnance}
        onPrint={handlePrintOrdonnance}
        onSend={handleSendOrdonnance}
      />
    </div>
  );
};

export default Ordonnances;
