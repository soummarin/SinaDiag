import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, isValid, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Examen, Patient } from "@/types/medical";

export type ExamenFormPayload = Omit<Examen, "id" | "doctor_id" | "created_at" | "updated_at">;

interface ExamenFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (examenData: ExamenFormPayload) => void | Promise<void>;
  editingExamen?: Examen | null;
  patients?: Patient[];
  defaultMedecin?: string;
}

const typeOptions = [
  { value: "clinique", label: "Clinique" },
  { value: "paraclinique", label: "Paraclinique" },
  { value: "orientation", label: "Orientation" },
  { value: "evacuation", label: "Évacuation" },
];

const categorieOptions: Record<string, string[]> = {
  clinique: ["Consultation générale", "Consultation spécialisée", "Bilan de santé"],
  paraclinique: ["Analyse sanguine", "Radiographie", "ECG", "Échographie"],
  orientation: ["Spécialiste cardiologue", "Spécialiste neurologue", "Spécialiste endocrinologue"],
  evacuation: ["Urgence hospitalière", "Transfert spécialisé"],
};

function parseDate(value?: string): Date {
  if (!value) return new Date();
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : new Date();
}

const ExamenForm = ({
  isOpen,
  onClose,
  onSubmit,
  editingExamen,
  patients = [],
  defaultMedecin = "",
}: ExamenFormProps) => {
  const [formData, setFormData] = useState({
    patient: "",
    patientId: "",
    type: "",
    categorie: "",
    date: new Date() as Date | undefined,
    medecin: defaultMedecin,
    diagnostic: "",
    orientation: "",
    urgence: "Normal",
    statut: "En attente",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExamen) {
      setFormData({
        patient: editingExamen.patient || "",
        patientId: editingExamen.patientId || "",
        type: editingExamen.type || "",
        categorie: editingExamen.categorie || "",
        date: parseDate(editingExamen.date),
        medecin: editingExamen.medecin || defaultMedecin,
        diagnostic: editingExamen.diagnostic || "",
        orientation: editingExamen.orientation || "",
        urgence: editingExamen.urgence || "Normal",
        statut: editingExamen.statut || "En attente",
      });
    } else {
      setFormData({
        patient: "",
        patientId: "",
        type: "",
        categorie: "",
        date: new Date(),
        medecin: defaultMedecin,
        diagnostic: "",
        orientation: "",
        urgence: "Normal",
        statut: "En attente",
      });
    }
  }, [editingExamen, isOpen, defaultMedecin]);

  const handlePatientSelect = (patientId: string) => {
    const found = patients.find((p) => p.id === patientId);
    if (found) {
      const fullName = `${found.prenom ? `${found.prenom} ` : ""}${found.nom}`.trim();
      setFormData((prev) => ({ ...prev, patientId: found.id, patient: fullName }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.type || !formData.categorie) {
      toast.error("Veuillez sélectionner le type et la catégorie de l'examen.");
      return;
    }
    if (!formData.medecin.trim()) {
      toast.error("Le nom du médecin est requis.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        patient: formData.patient.trim(),
        patientId: formData.patientId.trim(),
        type: formData.type,
        categorie: formData.categorie,
        date: formData.date ? format(formData.date, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"),
        medecin: formData.medecin.trim(),
        diagnostic: formData.diagnostic.trim(),
        orientation: formData.orientation.trim(),
        urgence: formData.urgence,
        statut: formData.statut,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Stethoscope className="w-5 h-5 text-medical-600" />
            <span>{editingExamen ? "Modifier l'Examen" : "Nouvel Examen Médical"}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardContent className="p-6 space-y-4">
              {patients.length > 0 && (
                <div>
                  <Label>Sélectionner un patient existant</Label>
                  <Select value={formData.patientId} onValueChange={handlePatientSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir dans la liste des patients..." />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {patients.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.prenom ? `${p.prenom} ${p.nom}` : p.nom} ({p.id})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="examen-patient">Patient *</Label>
                  <Input
                    id="examen-patient"
                    value={formData.patient}
                    onChange={(e) => setFormData({ ...formData, patient: e.target.value })}
                    placeholder="Nom complet du patient"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="examen-patientId">ID Patient (optionnel)</Label>
                  <Input
                    id="examen-patientId"
                    value={formData.patientId}
                    onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                    placeholder="P001"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Type d'examen *</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value, categorie: "" })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner le type" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {typeOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Catégorie *</Label>
                  <Select
                    value={formData.categorie}
                    onValueChange={(value) => setFormData({ ...formData, categorie: value })}
                    disabled={!formData.type}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner la catégorie" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {formData.type &&
                        categorieOptions[formData.type]?.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Date d'examen *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        className={cn(
                          "w-full justify-start text-left font-normal",
                          !formData.date && "text-muted-foreground"
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {formData.date ? format(formData.date, "PPP", { locale: fr }) : "Sélectionner une date"}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-white dark:bg-slate-900 border shadow-lg z-50">
                      <Calendar
                        mode="single"
                        selected={formData.date}
                        onSelect={(date) => setFormData({ ...formData, date })}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label htmlFor="examen-medecin">Médecin *</Label>
                  <Input
                    id="examen-medecin"
                    value={formData.medecin}
                    onChange={(e) => setFormData({ ...formData, medecin: e.target.value })}
                    placeholder="Dr. ..."
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label>Niveau d'urgence</Label>
                  <Select value={formData.urgence} onValueChange={(value) => setFormData({ ...formData, urgence: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      <SelectItem value="Normal">Normal</SelectItem>
                      <SelectItem value="Urgent">Urgent</SelectItem>
                      <SelectItem value="Critique">Critique</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Statut</Label>
                  <Select value={formData.statut} onValueChange={(value) => setFormData({ ...formData, statut: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      <SelectItem value="En attente">En attente</SelectItem>
                      <SelectItem value="Terminé">Terminé</SelectItem>
                      <SelectItem value="Résultats disponibles">Résultats disponibles</SelectItem>
                      <SelectItem value="Évacué">Évacué</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="diagnostic">Diagnostic *</Label>
                <Textarea
                  id="diagnostic"
                  value={formData.diagnostic}
                  onChange={(e) => setFormData({ ...formData, diagnostic: e.target.value })}
                  placeholder="Décrivez le diagnostic..."
                  rows={3}
                  required
                />
              </div>

              <div>
                <Label htmlFor="orientation">Orientation / Recommandations *</Label>
                <Textarea
                  id="orientation"
                  value={formData.orientation}
                  onChange={(e) => setFormData({ ...formData, orientation: e.target.value })}
                  placeholder="Orientation médicale et recommandations..."
                  rows={3}
                  required
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="medical-gradient" disabled={submitting}>
              {submitting ? "Enregistrement..." : editingExamen ? "Modifier l'Examen" : "Créer l'Examen"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ExamenForm;
