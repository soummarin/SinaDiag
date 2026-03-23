
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Calendar, 
  Pill,
  FileText,
  Download,
  Printer,
  Edit,
  Trash2,
  Send,
  Clock
} from "lucide-react";

interface Medicament {
  nom: string;
  posologie: string;
  duree: string;
}

interface Ordonnance {
  id: string;
  patient: string;
  patientId: string;
  medecin: string;
  date: string;
  statut: string;
  duree: string;
  medicaments: Medicament[];
  diagnostic: string;
  instructions: string;
}

interface OrdonnanceDetailsModalProps {
  ordonnance: Ordonnance | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (ordonnance: Ordonnance) => void;
  onDelete: (ordonnanceId: string) => void;
  onPrint: (ordonnance: Ordonnance) => void;
  onSend: (ordonnance: Ordonnance) => void;
}

const OrdonnanceDetailsModal = ({ 
  ordonnance, 
  isOpen, 
  onClose, 
  onEdit, 
  onDelete, 
  onPrint, 
  onSend 
}: OrdonnanceDetailsModalProps) => {
  if (!ordonnance) return null;

  const getStatutBadge = (statut: string) => {
    const colors = {
      "Active": "bg-success-100 text-success-700",
      "Terminée": "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200",
      "Urgente": "bg-red-100 text-red-700",
      "En attente": "bg-yellow-100 text-yellow-700"
    };
    return colors[statut as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white">
                <Pill className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-semibold">Ordonnance {ordonnance.id}</h2>
                <div className="flex items-center space-x-2 mt-1">
                  <Badge className={getStatutBadge(ordonnance.statut)}>
                    {ordonnance.statut}
                  </Badge>
                  <div className="flex items-center text-sm text-slate-600 dark:text-slate-400">
                    <Clock className="w-4 h-4 mr-1" />
                    <span>Durée: {ordonnance.duree}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" size="sm" onClick={() => onEdit(ordonnance)}>
                <Edit className="w-4 h-4 mr-1" />
                Modifier
              </Button>
              <Button variant="outline" size="sm" onClick={() => onPrint(ordonnance)}>
                <Printer className="w-4 h-4 mr-1" />
                Imprimer
              </Button>
              <Button variant="outline" size="sm" onClick={() => onSend(ordonnance)}>
                <Send className="w-4 h-4 mr-1" />
                Envoyer
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-6">
          {/* Informations Patient & Médecin */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <User className="w-5 h-5" />
                  <span>Patient</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Nom complet</p>
                  <p className="font-medium">{ordonnance.patient}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">ID Patient</p>
                  <p className="font-medium">{ordonnance.patientId}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="w-5 h-5" />
                  <span>Prescription</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm text-gray-500">Médecin prescripteur</p>
                  <p className="font-medium">{ordonnance.medecin}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Date de prescription</p>
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-gray-500" />
                    <span className="font-medium">{ordonnance.date}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Diagnostic */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>Diagnostic</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-medical-50 rounded-lg">
                <p className="text-slate-700 dark:text-slate-200">{ordonnance.diagnostic}</p>
              </div>
            </CardContent>
          </Card>

          {/* Médicaments */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Pill className="w-5 h-5" />
                <span>Médicaments Prescrits ({ordonnance.medicaments.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {ordonnance.medicaments.map((med, index) => (
                  <div key={index} className="flex items-center justify-between p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900">
                    <div className="space-y-1 flex-1">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{med.nom}</div>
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
            </CardContent>
          </Card>

          {/* Instructions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>Instructions Spéciales</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-yellow-50 rounded-lg border-l-4 border-yellow-400">
                <p className="text-yellow-800">{ordonnance.instructions}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Separator className="my-6" />

        <div className="flex justify-between">
          <Button 
            variant="destructive" 
            onClick={() => onDelete(ordonnance.id)}
            className="flex items-center space-x-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Supprimer</span>
          </Button>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={() => onSend(ordonnance)}>
              <Send className="w-4 h-4 mr-2" />
              Envoyer au Patient
            </Button>
            <Button onClick={onClose}>
              Fermer
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OrdonnanceDetailsModal;
