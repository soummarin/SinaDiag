
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Calendar, 
  GraduationCap, 
  Briefcase, 
  Users,
  Heart,
  AlertTriangle,
  Pill,
  ShieldAlert,
  Edit,
  Trash2,
  FileText,
  CalendarPlus
} from "lucide-react";

interface Patient {
  id: string;
  nom: string;
  prenom?: string;
  age: number;
  type: string;
  faculté?: string;
  niveau?: string;
  département?: string;
  grade?: string;
  service?: string;
  poste?: string;
  derniereConsultation: string;
  statut: string;
  email: string;
  telephone: string;
  cin?: string;
  adresse?: string;
  sexe?: string;
  dateNaissance?: string;
  antecedentsMedicaux?: string;
  allergies?: string;
  medicamentsActuels?: string;
  contactUrgence?: string;
  assuranceMedicale?: string;
}

interface PatientDetailsModalProps {
  patient: Patient | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (patient: Patient) => void;
  onDelete: (patientId: string) => void;
  onScheduleAppointment: (patient: Patient) => void;
  onViewHistory: (patient: Patient) => void;
}

const PatientDetailsModal = ({ 
  patient, 
  isOpen, 
  onClose, 
  onEdit, 
  onDelete, 
  onScheduleAppointment, 
  onViewHistory 
}: PatientDetailsModalProps) => {
  if (!patient) return null;

  const getTypeIcon = (type: string) => {
    switch(type) {
      case "étudiant": return <GraduationCap className="w-4 h-4" />;
      case "enseignant": return <Briefcase className="w-4 h-4" />;
      case "ats": return <Users className="w-4 h-4" />;
      default: return <User className="w-4 h-4" />;
    }
  };

  const getTypeBadge = (type: string) => {
    const colors = {
      "étudiant": "bg-blue-100 text-blue-700",
      "enseignant": "bg-green-100 text-green-700", 
      "ats": "bg-purple-100 text-purple-700"
    };
    return colors[type as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const getStatutBadge = (statut: string) => {
    return statut === "Actif" 
      ? "bg-green-100 text-green-700"
      : statut === "En suivi"
      ? "bg-yellow-100 text-yellow-700"
      : "bg-red-100 text-red-700";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white font-bold">
                {patient.nom.charAt(0)}{patient.prenom?.charAt(0) || ''}
              </div>
              <div>
                <h2 className="text-xl font-semibold">{patient.nom} {patient.prenom}</h2>
                <div className="flex items-center space-x-2 mt-1">
                  <Badge className={getTypeBadge(patient.type)}>
                    {getTypeIcon(patient.type)}
                    <span className="ml-1 capitalize">{patient.type}</span>
                  </Badge>
                  <Badge className={getStatutBadge(patient.statut)}>
                    {patient.statut}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" size="sm" onClick={() => onEdit(patient)}>
                <Edit className="w-4 h-4 mr-1" />
                Modifier
              </Button>
              <Button variant="outline" size="sm" onClick={() => onScheduleAppointment(patient)}>
                <CalendarPlus className="w-4 h-4 mr-1" />
                RDV
              </Button>
              <Button variant="outline" size="sm" onClick={() => onViewHistory(patient)}>
                <FileText className="w-4 h-4 mr-1" />
                Historique
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
          {/* Informations personnelles */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="w-5 h-5" />
                <span>Informations Personnelles</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">ID Patient</p>
                  <p className="font-medium">{patient.id}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Âge</p>
                  <p className="font-medium">{patient.age} ans</p>
                </div>
              </div>
              {patient.cin && (
                <div>
                  <p className="text-sm text-gray-500">CIN</p>
                  <p className="font-medium">{patient.cin}</p>
                </div>
              )}
              {patient.sexe && (
                <div>
                  <p className="text-sm text-gray-500">Sexe</p>
                  <p className="font-medium capitalize">{patient.sexe}</p>
                </div>
              )}
              {patient.dateNaissance && (
                <div>
                  <p className="text-sm text-gray-500">Date de Naissance</p>
                  <p className="font-medium">{patient.dateNaissance}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Contact */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Phone className="w-5 h-5" />
                <span>Contact</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-gray-500" />
                <span>{patient.telephone}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-gray-500" />
                <span>{patient.email}</span>
              </div>
              {patient.adresse && (
                <div className="flex items-start space-x-2">
                  <MapPin className="w-4 h-4 text-gray-500 mt-0.5" />
                  <span className="text-sm">{patient.adresse}</span>
                </div>
              )}
              {patient.contactUrgence && (
                <div>
                  <p className="text-sm text-gray-500">Contact d'urgence</p>
                  <p className="font-medium">{patient.contactUrgence}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Statut universitaire */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                {getTypeIcon(patient.type)}
                <span>Statut Universitaire</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {patient.type === "étudiant" && (
                <>
                  <div>
                    <p className="text-sm text-gray-500">Faculté</p>
                    <p className="font-medium">{patient.faculté}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Niveau</p>
                    <p className="font-medium">{patient.niveau}</p>
                  </div>
                </>
              )}
              {patient.type === "enseignant" && (
                <>
                  <div>
                    <p className="text-sm text-gray-500">Département</p>
                    <p className="font-medium">{patient.département}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Grade</p>
                    <p className="font-medium">{patient.grade}</p>
                  </div>
                </>
              )}
              {patient.type === "ats" && (
                <>
                  <div>
                    <p className="text-sm text-gray-500">Service</p>
                    <p className="font-medium">{patient.service}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-500">Poste</p>
                    <p className="font-medium">{patient.poste}</p>
                  </div>
                </>
              )}
              {patient.assuranceMedicale && (
                <div>
                  <p className="text-sm text-gray-500">Assurance Médicale</p>
                  <p className="font-medium">{patient.assuranceMedicale}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Informations médicales */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Heart className="w-5 h-5" />
                <span>Informations Médicales</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-gray-500">Dernière consultation</p>
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  <span>{patient.derniereConsultation}</span>
                </div>
              </div>
              {patient.antecedentsMedicaux && (
                <div>
                  <p className="text-sm text-gray-500 flex items-center space-x-1">
                    <FileText className="w-4 h-4" />
                    <span>Antécédents Médicaux</span>
                  </p>
                  <p className="text-sm bg-gray-50 p-2 rounded">{patient.antecedentsMedicaux}</p>
                </div>
              )}
              {patient.allergies && (
                <div>
                  <p className="text-sm text-gray-500 flex items-center space-x-1">
                    <AlertTriangle className="w-4 h-4 text-yellow-500" />
                    <span>Allergies</span>
                  </p>
                  <p className="text-sm bg-yellow-50 p-2 rounded text-yellow-800">{patient.allergies}</p>
                </div>
              )}
              {patient.medicamentsActuels && (
                <div>
                  <p className="text-sm text-gray-500 flex items-center space-x-1">
                    <Pill className="w-4 h-4 text-blue-500" />
                    <span>Médicaments Actuels</span>
                  </p>
                  <p className="text-sm bg-blue-50 p-2 rounded text-blue-800">{patient.medicamentsActuels}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Separator className="my-6" />

        <div className="flex justify-between">
          <Button 
            variant="destructive" 
            onClick={() => onDelete(patient.id)}
            className="flex items-center space-x-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Supprimer Patient</span>
          </Button>
          <Button onClick={onClose}>
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PatientDetailsModal;
