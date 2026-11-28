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
  Stethoscope,
  FileText,
  Download,
  Printer,
  Edit,
  Trash2,
  TestTube,
  Brain,
  Heart,
  Activity,
} from "lucide-react";
import type { Examen } from "@/types/medical";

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
  onPrintReport,
}: ExamenDetailsModalProps) => {
  if (!examen) return null;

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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white shrink-0">
                {getTypeIcon(examen.type)}
              </div>
              <div>
                <span className="text-xl font-semibold block">Examen {examen.id}</span>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <Badge className={getTypeBadge(examen.type)}>
                    {getTypeIcon(examen.type)}
                    <span className="ml-1 capitalize">{examen.type}</span>
                  </Badge>
                  <Badge className={getStatutBadge(examen.statut)}>{examen.statut}</Badge>
                  <Badge className={getUrgenceBadge(examen.urgence)}>{examen.urgence}</Badge>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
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
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>Informations Générales</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Catégorie</p>
                  <p className="font-medium">{examen.categorie}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date</p>
                  <p className="font-medium">{examen.date}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Médecin</p>
                  <p className="font-medium">{examen.medecin}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Patient</p>
                  <p className="font-medium">
                    {examen.patient} {examen.patientId ? `(${examen.patientId})` : ""}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Stethoscope className="w-5 h-5" />
                <span>Diagnostic et Orientation</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-muted-foreground mb-2">Diagnostic</p>
                <div className="p-3 bg-medical-50 dark:bg-sky-900/20 rounded-lg">
                  <p className="text-sm">{examen.diagnostic}</p>
                </div>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-2">Orientation</p>
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                  <p className="text-sm">{examen.orientation}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Separator className="my-6" />

        <div className="flex justify-between">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="flex items-center space-x-2">
                <Trash2 className="w-4 h-4" />
                <span>Supprimer</span>
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Supprimer l'examen {examen.id} ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Cette action supprimera définitivement cet examen médical.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => onDelete(examen.id)}>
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

export default ExamenDetailsModal;
