import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, isValid, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, Pill, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Medicament, Ordonnance, Patient } from "@/types/medical";

export type OrdonnanceFormPayload = Omit<Ordonnance, "id" | "doctor_id" | "created_at" | "updated_at">;

interface OrdonnanceFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (ordonnanceData: OrdonnanceFormPayload) => void | Promise<void>;
  editingOrdonnance?: Ordonnance | null;
  patients?: Patient[];
  defaultMedecin?: string;
}

const medicamentsSuggestions = [
  "Paracétamol 500mg",
  "Ibuprofène 400mg",
  "Amoxicilline 500mg",
  "Atorvastatine 20mg",
  "Amlodipine 5mg",
  "Oméprazole 20mg",
  "Metformine 500mg",
  "Aspirine 75mg",
  "Vitamine D 1000UI",
  "Magnésium 300mg",
];

function parseDate(value?: string): Date {
  if (!value) return new Date();
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : new Date();
}

const OrdonnanceForm = ({
  isOpen,
  onClose,
  onSubmit,
  editingOrdonnance,
  patients = [],
  defaultMedecin = "",
}: OrdonnanceFormProps) => {
  const [formData, setFormData] = useState({
    patient: "",
    patientId: "",
    medecin: defaultMedecin,
    date: new Date(),
    diagnostic: "",
    instructions: "",
    duree: "",
    statut: "Active",
    medicaments: [{ nom: "", posologie: "", duree: "" }] as Medicament[],
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingOrdonnance) {
      setFormData({
        patient: editingOrdonnance.patient || "",
        patientId: editingOrdonnance.patientId || "",
        medecin: editingOrdonnance.medecin || defaultMedecin,
        date: parseDate(editingOrdonnance.date),
        diagnostic: editingOrdonnance.diagnostic || "",
        instructions: editingOrdonnance.instructions || "",
        duree: editingOrdonnance.duree || "",
        statut: editingOrdonnance.statut || "Active",
        medicaments:
          editingOrdonnance.medicaments && editingOrdonnance.medicaments.length > 0
            ? editingOrdonnance.medicaments
            : [{ nom: "", posologie: "", duree: "" }],
      });
    } else {
      setFormData({
        patient: "",
        patientId: "",
        medecin: defaultMedecin,
        date: new Date(),
        diagnostic: "",
        instructions: "",
        duree: "",
        statut: "Active",
        medicaments: [{ nom: "", posologie: "", duree: "" }],
      });
    }
  }, [editingOrdonnance, isOpen, defaultMedecin]);

  const handlePatientSelect = (patientId: string) => {
    const found = patients.find((p) => p.id === patientId);
    if (found) {
      const fullName = `${found.prenom ? `${found.prenom} ` : ""}${found.nom}`.trim();
      setFormData((prev) => ({ ...prev, patientId: found.id, patient: fullName }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validMeds = formData.medicaments.filter((m) => m.nom.trim().length > 0);
    if (validMeds.length === 0) {
      toast.error("Ajoutez au moins un médicament.");
      return;
    }
    if (!formData.medecin.trim()) {
      toast.error("Le nom du médecin prescripteur est requis.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        patient: formData.patient.trim(),
        patientId: formData.patientId.trim(),
        medecin: formData.medecin.trim(),
        date: format(formData.date, "yyyy-MM-dd"),
        diagnostic: formData.diagnostic.trim(),
        instructions: formData.instructions.trim(),
        duree: formData.duree.trim(),
        statut: formData.statut,
        medicaments: validMeds,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const addMedicament = () => {
    setFormData((prev) => ({
      ...prev,
      medicaments: [...prev.medicaments, { nom: "", posologie: "", duree: "" }],
    }));
  };

  const removeMedicament = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      medicaments: prev.medicaments.filter((_, i) => i !== index),
    }));
  };

  const updateMedicament = (index: number, field: keyof Medicament, value: string) => {
    setFormData((prev) => {
      const next = [...prev.medicaments];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, medicaments: next };
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <Pill className="w-5 h-5 text-medical-600" />
            <span>{editingOrdonnance ? "Modifier l'Ordonnance" : "Nouvelle Ordonnance"}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Informations Générales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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
                  <Label htmlFor="ord-patient">Patient *</Label>
                  <Input
                    id="ord-patient"
                    value={formData.patient}
                    onChange={(e) => setFormData({ ...formData, patient: e.target.value })}
                    placeholder="Nom complet du patient"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="ord-patientId">ID Patient (optionnel)</Label>
                  <Input
                    id="ord-patientId"
                    value={formData.patientId}
                    onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                    placeholder="P001"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="ord-medecin">Médecin prescripteur *</Label>
                  <Input
                    id="ord-medecin"
                    value={formData.medecin}
                    onChange={(e) => setFormData({ ...formData, medecin: e.target.value })}
                    placeholder="Dr. ..."
                    required
                  />
                </div>
                <div>
                  <Label>Date de prescription *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="outline" className={cn("w-full justify-start text-left font-normal")}>
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(formData.date, "PPP", { locale: fr })}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 bg-white dark:bg-slate-900 border shadow-lg z-50">
                      <Calendar
                        mode="single"
                        selected={formData.date}
                        onSelect={(date) => setFormData({ ...formData, date: date || new Date() })}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="duree">Durée du traitement</Label>
                  <Input
                    id="duree"
                    value={formData.duree}
                    onChange={(e) => setFormData({ ...formData, duree: e.target.value })}
                    placeholder="ex: 7 jours, 30 jours"
                  />
                </div>
                <div>
                  <Label>Statut</Label>
                  <Select value={formData.statut} onValueChange={(value) => setFormData({ ...formData, statut: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="En attente">En attente</SelectItem>
                      <SelectItem value="Urgente">Urgente</SelectItem>
                      <SelectItem value="Terminée">Terminée</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Diagnostic *</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={formData.diagnostic}
                onChange={(e) => setFormData({ ...formData, diagnostic: e.target.value })}
                placeholder="Diagnostic médical..."
                rows={3}
                required
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Médicaments</span>
                <Button type="button" onClick={addMedicament} size="sm" variant="outline">
                  <Plus className="w-4 h-4 mr-1" />
                  Ajouter
                </Button>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {formData.medicaments.map((med, index) => (
                <div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end p-4 border rounded-lg">
                  <div className="md:col-span-5">
                    <Label>Médicament *</Label>
                    <Input
                      value={med.nom}
                      onChange={(e) => updateMedicament(index, "nom", e.target.value)}
                      placeholder="Nom du médicament"
                      list={`medicaments-${index}`}
                      required
                    />
                    <datalist id={`medicaments-${index}`}>
                      {medicamentsSuggestions.map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                      ))}
                    </datalist>
                  </div>
                  <div className="md:col-span-4">
                    <Label>Posologie</Label>
                    <Input
                      value={med.posologie}
                      onChange={(e) => updateMedicament(index, "posologie", e.target.value)}
                      placeholder="ex: 1 cp x 3/jour"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Label>Durée</Label>
                    <Input
                      value={med.duree}
                      onChange={(e) => updateMedicament(index, "duree", e.target.value)}
                      placeholder="ex: 7 jours"
                    />
                  </div>
                  <div className="md:col-span-1">
                    {formData.medicaments.length > 1 && (
                      <Button
                        type="button"
                        aria-label="Retirer ce médicament"
                        variant="outline"
                        size="sm"
                        onClick={() => removeMedicament(index)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Instructions Spéciales</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={formData.instructions}
                onChange={(e) => setFormData({ ...formData, instructions: e.target.value })}
                placeholder="Instructions particulières, précautions, conseils..."
                rows={3}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="medical-gradient" disabled={submitting}>
              {submitting ? "Enregistrement..." : editingOrdonnance ? "Modifier l'Ordonnance" : "Créer l'Ordonnance"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default OrdonnanceForm;
