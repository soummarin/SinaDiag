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
import { User, Calendar, Pill, FileText, Printer, Edit, Trash2, Send, Clock } from "lucide-react";
import type { Ordonnance } from "@/types/medical";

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
  onSend,
}: OrdonnanceDetailsModalProps) => {
  if (!ordonnance) return null;

  const getStatutBadge = (statut: string) => {
    const colors: Record<string, string> = {
      Active: "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300",
      Terminée: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200",
      Urgente: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
      "En attente": "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
    };
    return colors[statut] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white shrink-0">
                <Pill className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xl font-semibold block">Ordonnance {ordonnance.id}</span>
                <div className="flex items-center space-x-2 mt-1">
                  <Badge className={getStatutBadge(ordonnance.statut)}>{ordonnance.statut}</Badge>
                  {ordonnance.duree && (
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Clock className="w-4 h-4 mr-1" />
                      <span>Durée: {ordonnance.duree}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => onEdit(ordonnance)}>
                <Edit className="w-4 h-4 mr-1" />
                Modifier
              </Button>
              <Button variant="outline" size="sm" onClick={() => onPrint(ordonnance)}>
                <Printer className="w-4 h-4 mr-1" />
                Imprimer / PDF
              </Button>
              <Button variant="outline" size="sm" onClick={() => onSend(ordonnance)}>
                <Send className="w-4 h-4 mr-1" />
                Envoyer
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 mt-6">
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
                  <p className="text-sm text-muted-foreground">Nom complet</p>
                  <p className="font-medium">{ordonnance.patient}</p>
                </div>
                {ordonnance.patientId && (
                  <div>
                    <p className="text-sm text-muted-foreground">ID Patient</p>
                    <p className="font-medium">{ordonnance.patientId}</p>
                  </div>
                )}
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
                  <p className="text-sm text-muted-foreground">Médecin prescripteur</p>
                  <p className="font-medium">{ordonnance.medecin}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Date de prescription</p>
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">{ordonnance.date}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="w-5 h-5" />
                <span>Diagnostic</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="p-4 bg-medical-50 dark:bg-sky-900/20 rounded-lg">
                <p className="text-slate-700 dark:text-slate-200">{ordonnance.diagnostic}</p>
              </div>
            </CardContent>
          </Card>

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
                  <div
                    key={index}
                    className="flex items-center justify-between p-4 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{med.nom}</div>
                      <div className="text-sm text-slate-600 dark:text-slate-400">{med.posologie || "Posologie non précisée"}</div>
                    </div>
                    {med.duree && (
                      <Badge variant="outline" className="text-xs">
                        {med.duree}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {ordonnance.instructions && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="w-5 h-5" />
                  <span>Instructions Spéciales</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border-l-4 border-yellow-400">
                  <p className="text-yellow-800 dark:text-yellow-300">{ordonnance.instructions}</p>
                </div>
              </CardContent>
            </Card>
          )}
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
                <AlertDialogTitle>Supprimer l'ordonnance {ordonnance.id} ?</AlertDialogTitle>
                <AlertDialogDescription>
                  Cette action supprimera définitivement cette ordonnance.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => onDelete(ordonnance.id)}>
                  Supprimer
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          <div className="flex space-x-2">
            <Button variant="outline" onClick={() => onSend(ordonnance)}>
              <Send className="w-4 h-4 mr-2" />
              Envoyer par e-mail
            </Button>
            <Button onClick={onClose}>Fermer</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default OrdonnanceDetailsModal;
