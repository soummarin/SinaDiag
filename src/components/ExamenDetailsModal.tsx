
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Calendar, 
  Stethoscope,
  FileText,
  Download,
  Printer,
  Edit,
  Trash2,
  TestTube,
  Brain,
  Heart,
  Activity
} from "lucide-react";

interface Examen {
  id: string;
  patient: string;
  patientId: string;
  type: string;
  categorie: string;
  date: string;
  medecin: string;
  statut: string;
  diagnostic: string;
  orientation: string;
  urgence: string;
}

interface ExamenDetailsModalProps {
  examen: Examen | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (examen: Examen) => void;
  onDelete: (examenId: string) => void;
  onDownloadReport: (examen: Examen) => void;
  onPrintReport: (examen: Examen) => void;
}

const ExamenDetailsModal = ({ 
  examen, 
  isOpen, 
  onClose, 
  onEdit, 
  onDelete, 
  onDownloadReport, 
  onPrintReport 
}: ExamenDetailsModalProps) => {
  if (!examen) return null;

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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white">
                {getTypeIcon(examen.type)}
              </div>
              <div>
                <h2 className="text-xl font-semibold">Examen {examen.id}</h2>
                <div className="flex items-center space-x-2 mt-1">
                  <Badge className={getTypeBadge(examen.type)}>
                    {getTypeIcon(examen.type)}
                    <span className="ml-1 capitalize">{examen.type}</span>
                  </Badge>
                  <Badge className={getStatutBadge(examen.statut)}>
                    {examen.statut}
                  </Badge>
                  <Badge className={getUrgenceBadge(examen.urgence)}>
                    {examen.urgence}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" size="sm" onClick={() => onEdit(examen)}>
                <Edit className="w-4 h-4 mr-1" />
                Modifier
              </Button>
              <Button variant="outline" size="sm" onClick={() => onDownloadReport(examen)}>
                <Download className="w-4 h-4 mr-1" />
                Rapport
              </Button>
              <Button variant="outline" size="sm" onClick={() => onPrintReport(examen)}>
                <Printer className="w-4 h-4 mr-1" />
                Imprimer
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-6">
          {/* Informations générales */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>Informations Générales</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-500">Catégorie</p>
                  <p className="font-medium">{examen.categorie}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Date</p>
                  <p className="font-medium">{examen.date}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Médecin</p>
                  <p className="font-medium">{examen.medecin}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Patient</p>
                  <p className="font-medium">{examen.patient} ({examen.patientId})</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Diagnostic et Orientation */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Stethoscope className="w-5 h-5" />
                <span>Diagnostic et Orientation</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-gray-500 mb-2">Diagnostic</p>
                <div className="p-3 bg-medical-50 rounded-lg">
                  <p className="text-sm">{examen.diagnostic}</p>
                </div>
              </div>
              <div>
                <p className="text-sm text-gray-500 mb-2">Orientation</p>
                <div className="p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm">{examen.orientation}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Separator className="my-6" />

        <div className="flex justify-between">
          <Button 
            variant="destructive" 
            onClick={() => onDelete(examen.id)}
            className="flex items-center space-x-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Supprimer</span>
          </Button>
          <Button onClick={onClose}>
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ExamenDetailsModal;
