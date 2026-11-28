import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  Edit,
  Trash2,
  FileText,
  CalendarPlus,
} from "lucide-react";
import type { Patient } from "@/types/medical";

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
  onViewHistory,
}: PatientDetailsModalProps) => {
  if (!patient) return null;

  const normType = (patient.type || "").toLowerCase();
  const isStudent = normType === "etudiant" || normType === "étudiant";
  const faculte = patient.faculte || patient.faculté;
  const departement = patient.departement || patient.département;

  const getTypeIcon = () => {
    if (isStudent) return <GraduationCap className="w-4 h-4" />;
    if (normType === "enseignant") return <Briefcase className="w-4 h-4" />;
    if (normType === "ats") return <Users className="w-4 h-4" />;
    return <User className="w-4 h-4" />;
  };

  const getTypeBadge = () => {
    if (isStudent) return "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300";
    if (normType === "enseignant") return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
    if (normType === "ats") return "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300";
    return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const getStatutBadge = (statut: string) => {
    if (statut === "Actif") return "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300";
    if (statut === "En suivi") return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300";
    return "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white font-bold shrink-0">
                {(patient.nom || "P").charAt(0).toUpperCase()}
                {patient.prenom?.charAt(0).toUpperCase() || ""}
              </div>
              <div>
                <span className="text-xl font-semibold block">
                  {patient.nom} {patient.prenom}
                </span>
                <div className="flex items-center space-x-2 mt-1">
                  <Badge className={getTypeBadge()}>
                    {getTypeIcon()}
                    <span className="ml-1 capitalize">{patient.type}</span>
                  </Badge>
                  <Badge className={getStatutBadge(patient.statut)}>{patient.statut}</Badge>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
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
                  <p className="text-sm text-muted-foreground">ID Patient</p>
                  <p className="font-medium">{patient.id}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Âge</p>
                  <p className="font-medium">{patient.age != null ? `${patient.age} ans` : "—"}</p>
                </div>
              </div>
              {patient.cin && (
                <div>
                  <p className="text-sm text-muted-foreground">CIN</p>
                  <p className="font-medium">{patient.cin}</p>
                </div>
              )}
              {patient.sexe && (
                <div>
                  <p className="text-sm text-muted-foreground">Sexe</p>
                  <p className="font-medium capitalize">{patient.sexe}</p>
                </div>
              )}
              {patient.dateNaissance && (
                <div>
                  <p className="text-sm text-muted-foreground">Date de Naissance</p>
                  <p className="font-medium">{patient.dateNaissance}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Phone className="w-5 h-5" />
                <span>Contact</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center space-x-2">
                <Phone className="w-4 h-4 text-muted-foreground" />
                <span>{patient.telephone || "Non renseigné"}</span>
              </div>
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-muted-foreground" />
                <span>{patient.email || "Non renseigné"}</span>
              </div>
              {patient.adresse && (
                <div className="flex items-start space-x-2">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <span className="text-sm">{patient.adresse}</span>
                </div>
              )}
              {patient.contactUrgence && (
                <div>
                  <p className="text-sm text-muted-foreground">Contact d'urgence</p>
                  <p className="font-medium">{patient.contactUrgence}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                {getTypeIcon()}
                <span>Statut Universitaire</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isStudent && (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground">Faculté</p>
                    <p className="font-medium capitalize">{faculte || "—"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Niveau</p>
                    <p className="font-medium">{patient.niveau || "—"}</p>
                  </div>
                </>
              )}
              {normType === "enseignant" && (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground">Département</p>
                    <p className="font-medium">{departement || "—"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Grade</p>
                    <p className="font-medium capitalize">{patient.grade || "—"}</p>
                  </div>
                </>
              )}
              {normType === "ats" && (
                <>
                  <div>
                    <p className="text-sm text-muted-foreground">Service</p>
                    <p className="font-medium">{patient.service || "—"}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Poste</p>
                    <p className="font-medium">{patient.poste || "—"}</p>
                  </div>
                </>
              )}
              {patient.assuranceMedicale && (
                <div>
                  <p className="text-sm text-muted-foreground">Assurance Médicale</p>
                  <p className="font-medium">{patient.assuranceMedicale}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Heart className="w-5 h-5" />
                <span>Informations Médicales</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-sm text-muted-foreground">Dernière consultation</p>
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <span>{patient.derniereConsultation || "Aucune"}</span>
                </div>
              </div>
              {patient.antecedentsMedicaux && (
                <div>
                  <p className="text-sm text-muted-foreground flex items-center space-x-1">
                    <FileText className="w-4 h-4" />
                    <span>Antécédents Médicaux</span>
                  </p>
                  <p className="text-sm bg-slate-50 dark:bg-slate-800 p-2 rounded mt-1">{patient.antecedentsMedicaux}</p>
                </div>
              )}
              {patient.allergies && (
                <div>
                  <p className="text-sm text-muted-foreground flex items-center space-x-1">
                    <AlertTriangle className="w-4 h-4 text-yellow-500" />
                    <span>Allergies</span>
                  </p>
                  <p className="text-sm bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded text-yellow-800 dark:text-yellow-300 mt-1">
                    {patient.allergies}
                  </p>
                </div>
              )}
              {patient.medicamentsActuels && (
                <div>
                  <p className="text-sm text-muted-foreground flex items-center space-x-1">
                    <Pill className="w-4 h-4 text-blue-500" />
                    <span>Médicaments Actuels</span>
                  </p>
                  <p className="text-sm bg-blue-50 dark:bg-blue-900/20 p-2 rounded text-blue-800 dark:text-blue-300 mt-1">
                    {patient.medicamentsActuels}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Separator className="my-6" />

        <div className="flex justify-between">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="flex items-center space-x-2">
                <Trash2 className="w-4 h-4" />
                <span>Supprimer Patient</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmer la suppression</AlertDialogTitle>
                <AlertDialogDescription>
                  Voulez-vous vraiment supprimer le dossier de{" "}
                  <strong>
                    {patient.nom} {patient.prenom}
                  </strong>{" "}
                  ({patient.id}) ? Cette action est irréversible.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-red-600 hover:bg-red-700"
                  onClick={() => onDelete(patient.id)}
                >
                  Supprimer
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <Button onClick={onClose}>Fermer</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PatientDetailsModal;
