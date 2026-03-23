import { useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { 
  Search, 
  Plus, 
  Filter, 
  Calendar as CalendarIcon,
  Clock,
  User,
  MapPin,
  Phone,
  Mail,
  CheckCircle,
  XCircle,
  AlertCircle,
  Edit,
  Trash2,
  MoreVertical
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import RendezVousForm from "@/components/RendezVousForm";
import { useToast } from "@/hooks/use-toast";

const RendezVous = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRdv, setEditingRdv] = useState(null);
  const { toast } = useToast();

  const rendezVousData = [
    {
      id: "RDV001",
      patient: "Sarah Martin",
      patientId: "P001",
      type: "Consultation générale",
      date: "2024-06-08",
      heure: "09:00",
      duree: "30 min",
      medecin: "Dr. Hassan Alami",
      cabinet: "Cabinet 1",
      statut: "Confirmé",
      motif: "Suivi fatigue chronique",
      telephone: "0612345678",
      email: "sarah.martin@univ.ma",
      notes: "Première consultation de suivi"
    },
    {
      id: "RDV002",
      patient: "Prof. Ahmed Ben Ali",
      patientId: "P002", 
      type: "Bilan de santé",
      date: "2024-06-08",
      heure: "10:30",
      duree: "45 min",
      medecin: "Dr. Fatima Zarrouk",
      cabinet: "Cabinet 2",
      statut: "En attente",
      motif: "Contrôle cholestérol",
      telephone: "0687654321",
      email: "ahmed.benali@univ.ma",
      notes: "Apporter les dernières analyses"
    },
    {
      id: "RDV003",
      patient: "Karim Hassani",
      patientId: "P004",
      type: "Consultation urgente",
      date: "2024-06-08",
      heure: "14:00",
      duree: "30 min", 
      medecin: "Dr. Hassan Alami",
      cabinet: "Cabinet 1",
      statut: "Annulé",
      motif: "Palpitations cardiaques",
      telephone: "0656789123",
      email: "karim.hassani@univ.ma",
      notes: "Patient reporté à la semaine prochaine"
    },
    {
      id: "RDV004",
      patient: "Fatima Zahra Idrissi",
      patientId: "P003",
      type: "Suivi spécialisé",
      date: "2024-06-08",
      heure: "15:30",
      duree: "30 min",
      medecin: "Dr. Said Benjelloun",
      cabinet: "Cabinet 3",
      statut: "Confirmé",
      motif: "Suivi hypertension",
      telephone: "0698765432",
      email: "fatima.idrissi@univ.ma",
      notes: "Apporter carnet de tension"
    },
    {
      id: "RDV005",
      patient: "Dr. Nadia Bennani",
      patientId: "P005",
      type: "Consultation préventive",
      date: "2024-06-09",
      heure: "11:00",
      duree: "30 min",
      medecin: "Dr. Rachid Tahiri",
      cabinet: "Cabinet 2",
      statut: "Programmé",
      motif: "Bilan annuel",
      telephone: "0634567890", 
      email: "nadia.bennani@univ.ma",
      notes: "Vaccinations à vérifier"
    }
  ];

  const todayRdv = rendezVousData.filter(rdv => rdv.date === "2024-06-08");
  const filteredRdv = rendezVousData.filter(rdv => 
    rdv.patient.toLowerCase().includes(searchTerm.toLowerCase()) ||
    rdv.motif.toLowerCase().includes(searchTerm.toLowerCase()) ||
    rdv.medecin.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatutBadge = (statut: string) => {
    const colors = {
      "Confirmé": "bg-success-100 text-success-700",
      "En attente": "bg-yellow-100 text-yellow-700",
      "Annulé": "bg-red-100 text-red-700",
      "Programmé": "bg-medical-100 text-medical-700",
      "Terminé": "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
    };
    return colors[statut as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const getStatutIcon = (statut: string) => {
    switch(statut) {
      case "Confirmé": return <CheckCircle className="w-4 h-4" />;
      case "Annulé": return <XCircle className="w-4 h-4" />;
      case "En attente": return <AlertCircle className="w-4 h-4" />;
      default: return <CalendarIcon className="w-4 h-4" />;
    }
  };

  const getTypeColor = (type: string) => {
    const colors = {
      "Consultation générale": "border-l-blue-400",
      "Bilan de santé": "border-l-green-400",
      "Consultation urgente": "border-l-red-400",
      "Suivi spécialisé": "border-l-purple-400",
      "Consultation préventive": "border-l-yellow-400"
    };
    return colors[type as keyof typeof colors] || "border-l-gray-400";
  };

  const handleNewRdv = () => {
    setEditingRdv(null);
    setIsFormOpen(true);
  };

  const handleEditRdv = (rdv: any) => {
    setEditingRdv(rdv);
    setIsFormOpen(true);
  };

  const handleSubmitRdv = (rdvData: any) => {
    toast({
      title: editingRdv ? "Rendez-vous modifié" : "Rendez-vous créé",
      description: editingRdv 
        ? `Le rendez-vous ${rdvData.id} a été modifié avec succès.`
        : `Nouveau rendez-vous ${rdvData.id} créé avec succès.`,
    });
  };

  const handleConfirmRdv = (rdvId: string) => {
    toast({
      title: "Rendez-vous confirmé",
      description: `Le rendez-vous ${rdvId} a été confirmé.`,
    });
  };

  const handleCancelRdv = (rdvId: string) => {
    toast({
      title: "Rendez-vous annulé",
      description: `Le rendez-vous ${rdvId} a été annulé.`,
    });
  };

  const handleDeleteRdv = (rdvId: string) => {
    toast({
      title: "Rendez-vous supprimé",
      description: `Le rendez-vous ${rdvId} a été supprimé avec succès.`,
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Rendez-vous</h1>
            <p className="text-slate-600 dark:text-slate-400">Planning et programmation des consultations</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={handleNewRdv}>
          <Plus className="w-4 h-4 mr-2" />
          Nouveau RDV
        </Button>
      </div>

      {/* Search */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par patient, motif ou médecin..."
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

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Calendar */}
        <Card className="border-0 medical-shadow">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <CalendarIcon className="w-5 h-5 text-medical-600" />
              <span>Calendrier</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              className="rounded-md border-0"
            />
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Aujourd'hui</span>
                <Badge variant="outline">{todayRdv.length} RDV</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Cette semaine</span>
                <Badge variant="outline">{rendezVousData.length} RDV</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rendez-vous List */}
        <div className="lg:col-span-3">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-medical-600" />
                  <span>Rendez-vous d'Aujourd'hui</span>
                </div>
                <Badge variant="outline">{todayRdv.length} consultations</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {todayRdv.map((rdv) => (
                <div key={rdv.id} className={`p-4 border-l-4 ${getTypeColor(rdv.type)} bg-white dark:bg-slate-900 rounded-lg shadow-sm hover-lift`}>
                  <div className="flex items-start justify-between">
                    <div className="space-y-3 flex-1">
                      {/* Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <span className="font-semibold text-slate-800 dark:text-slate-100">{rdv.heure}</span>
                            <span className="text-sm text-slate-500 dark:text-slate-400">({rdv.duree})</span>
                          </div>
                          <Badge className={getStatutBadge(rdv.statut)}>
                            {getStatutIcon(rdv.statut)}
                            <span className="ml-1">{rdv.statut}</span>
                          </Badge>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                            <DropdownMenuItem onClick={() => handleEditRdv(rdv)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleConfirmRdv(rdv.id)}>
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Confirmer
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleCancelRdv(rdv.id)}>
                              <XCircle className="w-4 h-4 mr-2" />
                              Annuler
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              onClick={() => handleDeleteRdv(rdv.id)}
                              className="text-red-600"
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      {/* Patient Info */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <div>
                              <div className="font-medium text-slate-800 dark:text-slate-100">{rdv.patient}</div>
                              <div className="text-sm text-slate-500 dark:text-slate-400">ID: {rdv.patientId}</div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <MapPin className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <div>
                              <div className="text-sm font-medium text-slate-700 dark:text-slate-200">{rdv.medecin}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">{rdv.cabinet}</div>
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <Phone className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.telephone}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Mail className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.email}</span>
                          </div>
                        </div>
                      </div>

                      {/* Motif & Type */}
                      <div className="space-y-2">
                        <div>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Type: </span>
                          <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.type}</span>
                        </div>
                        <div>
                          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Motif: </span>
                          <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.motif}</span>
                        </div>
                        {rdv.notes && (
                          <div>
                            <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Notes: </span>
                            <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.notes}</span>
                          </div>
                        )}
                      </div>

                      {/* Actions */}
                      <div className="flex items-center space-x-2 pt-2">
                        <Button size="sm" variant="outline" onClick={() => handleConfirmRdv(rdv.id)}>
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Confirmer
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleEditRdv(rdv)}>
                          <Edit className="w-4 h-4 mr-1" />
                          Modifier
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleCancelRdv(rdv.id)}>
                          <XCircle className="w-4 h-4 mr-1" />
                          Annuler
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-6">
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-success-600">
                {rendezVousData.filter(rdv => rdv.statut === "Confirmé").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Confirmés</div>
            </Card>
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-yellow-600">
                {rendezVousData.filter(rdv => rdv.statut === "En attente").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">En attente</div>
            </Card>
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-medical-600">
                {rendezVousData.filter(rdv => rdv.statut === "Programmé").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Programmés</div>
            </Card>
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-red-600">
                {rendezVousData.filter(rdv => rdv.statut === "Annulé").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Annulés</div>
            </Card>
          </div>
        </div>
      </div>

      {/* Modal */}
      <RendezVousForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitRdv}
        editingRdv={editingRdv}
      />
    </div>
  );
};

export default RendezVous;
