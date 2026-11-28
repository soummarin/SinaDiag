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
import { CalendarIcon, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Patient, RendezVous } from "@/types/medical";

export type RendezVousFormPayload = Omit<RendezVous, "id" | "doctor_id" | "created_at" | "updated_at">;

interface RendezVousFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (rdvData: RendezVousFormPayload) => void | Promise<void>;
  editingRdv?: RendezVous | null;
  patients?: Patient[];
  initialPatient?: Patient | null;
  initialDate?: Date;
  defaultMedecin?: string;
}

const typeOptions = [
  "Consultation générale",
  "Bilan de santé",
  "Consultation urgente",
  "Suivi spécialisé",
  "Consultation préventive",
];

const cabinetOptions = ["Cabinet 1", "Cabinet 2", "Cabinet 3", "Salle d'urgence"];

const heureOptions = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
  "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
];

function parseDate(value?: string, fallback?: Date): Date {
  if (!value) return fallback || new Date();
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : fallback || new Date();
}

const RendezVousForm = ({
  isOpen,
  onClose,
  onSubmit,
  editingRdv,
  patients = [],
  initialPatient,
  initialDate,
  defaultMedecin = "",
}: RendezVousFormProps) => {
  const [formData, setFormData] = useState({
    patient: "",
    patientId: "",
    type: "Consultation générale",
    date: initialDate || new Date(),
    heure: "09:00",
    duree: "30 min",
    medecin: defaultMedecin,
    cabinet: "Cabinet 1",
    motif: "",
    telephone: "",
    email: "",
    notes: "",
    statut: "Programmé",
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingRdv) {
      setFormData({
        patient: editingRdv.patient || "",
        patientId: editingRdv.patientId || "",
        type: editingRdv.type || "Consultation générale",
        date: parseDate(editingRdv.date, initialDate),
        heure: editingRdv.heure || "09:00",
        duree: editingRdv.duree || "30 min",
        medecin: editingRdv.medecin || defaultMedecin,
        cabinet: editingRdv.cabinet || "Cabinet 1",
        motif: editingRdv.motif || "",
        telephone: editingRdv.telephone || "",
        email: editingRdv.email || "",
        notes: editingRdv.notes || "",
        statut: editingRdv.statut || "Programmé",
      });
    } else if (initialPatient) {
      const fullName = `${initialPatient.prenom ? `${initialPatient.prenom} ` : ""}${initialPatient.nom}`.trim();
      setFormData({
        patient: fullName,
        patientId: initialPatient.id,
        type: "Consultation générale",
        date: initialDate || new Date(),
        heure: "09:00",
        duree: "30 min",
        medecin: defaultMedecin,
        cabinet: "Cabinet 1",
        motif: "",
        telephone: initialPatient.telephone || "",
        email: initialPatient.email || "",
        notes: "",
        statut: "Programmé",
      });
    } else {
      setFormData({
        patient: "",
        patientId: "",
        type: "Consultation générale",
        date: initialDate || new Date(),
        heure: "09:00",
        duree: "30 min",
        medecin: defaultMedecin,
        cabinet: "Cabinet 1",
        motif: "",
        telephone: "",
        email: "",
        notes: "",
        statut: "Programmé",
      });
    }
  }, [editingRdv, isOpen, initialPatient, initialDate, defaultMedecin]);

  const handlePatientSelect = (patientId: string) => {
    const found = patients.find((p) => p.id === patientId);
    if (found) {
      const fullName = `${found.prenom ? `${found.prenom} ` : ""}${found.nom}`.trim();
      setFormData((prev) => ({
        ...prev,
        patientId: found.id,
        patient: fullName,
        telephone: found.telephone || prev.telephone,
        email: found.email || prev.email,
      }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.type || !formData.heure) {
      toast.error("Veuillez sélectionner le type et l'heure du rendez-vous.");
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
        date: format(formData.date, "yyyy-MM-dd"),
        heure: formData.heure,
        duree: formData.duree,
        medecin: formData.medecin.trim(),
        cabinet: formData.cabinet,
        motif: formData.motif.trim(),
        telephone: formData.telephone.trim(),
        email: formData.email.trim(),
        notes: formData.notes.trim(),
        statut: formData.statut,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-slate-900">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <CalendarIcon className="w-5 h-5 text-medical-600" />
            <span>{editingRdv ? "Modifier le Rendez-vous" : "Nouveau Rendez-vous"}</span>
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="w-5 h-5" />
                <span>Informations Patient</span>
              </CardTitle>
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
                  <Label htmlFor="rdv-patient">Patient *</Label>
                  <Input
                    id="rdv-patient"
                    value={formData.patient}
                    onChange={(e) => setFormData({ ...formData, patient: e.target.value })}
                    placeholder="Nom complet du patient"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="rdv-patientId">ID Patient (optionnel)</Label>
                  <Input
                    id="rdv-patientId"
                    value={formData.patientId}
                    onChange={(e) => setFormData({ ...formData, patientId: e.target.value })}
                    placeholder="P001"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="rdv-tel">Téléphone</Label>
                  <Input
                    id="rdv-tel"
                    type="tel"
                    value={formData.telephone}
                    onChange={(e) => setFormData({ ...formData, telephone: e.target.value })}
                    placeholder="0612345678"
                  />
                </div>
                <div>
                  <Label htmlFor="rdv-email">Email</Label>
                  <Input
                    id="rdv-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="patient@email.com"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="w-5 h-5" />
                <span>Détails du Rendez-vous</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Type de consultation *</Label>
                <Select value={formData.type} onValueChange={(value) => setFormData({ ...formData, type: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner le type" />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                    {typeOptions.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <Label>Date *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button type="button" variant="outline" className="w-full justify-start text-left font-normal">
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {format(formData.date, "dd/MM/yyyy", { locale: fr })}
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
                <div>
                  <Label>Heure *</Label>
                  <Select value={formData.heure} onValueChange={(value) => setFormData({ ...formData, heure: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Heure" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {heureOptions.map((heure) => (
                        <SelectItem key={heure} value={heure}>
                          {heure}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Durée</Label>
                  <Select value={formData.duree} onValueChange={(value) => setFormData({ ...formData, duree: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      <SelectItem value="15 min">15 min</SelectItem>
                      <SelectItem value="30 min">30 min</SelectItem>
                      <SelectItem value="45 min">45 min</SelectItem>
                      <SelectItem value="60 min">60 min</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="rdv-medecin">Médecin *</Label>
                  <Input
                    id="rdv-medecin"
                    value={formData.medecin}
                    onChange={(e) => setFormData({ ...formData, medecin: e.target.value })}
                    placeholder="Dr. ..."
                    required
                  />
                </div>
                <div>
                  <Label>Cabinet</Label>
                  <Select value={formData.cabinet} onValueChange={(value) => setFormData({ ...formData, cabinet: value })}>
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner le cabinet" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {cabinetOptions.map((cabinet) => (
                        <SelectItem key={cabinet} value={cabinet}>
                          {cabinet}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Statut</Label>
                <Select value={formData.statut} onValueChange={(value) => setFormData({ ...formData, statut: value })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                    <SelectItem value="Programmé">Programmé</SelectItem>
                    <SelectItem value="Confirmé">Confirmé</SelectItem>
                    <SelectItem value="En attente">En attente</SelectItem>
                    <SelectItem value="Annulé">Annulé</SelectItem>
                    <SelectItem value="Terminé">Terminé</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Motif et Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="motif">Motif de consultation *</Label>
                <Textarea
                  id="motif"
                  value={formData.motif}
                  onChange={(e) => setFormData({ ...formData, motif: e.target.value })}
                  placeholder="Raison de la consultation..."
                  rows={2}
                  required
                />
              </div>
              <div>
                <Label htmlFor="notes">Notes complémentaires</Label>
                <Textarea
                  id="notes"
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Informations complémentaires..."
                  rows={2}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="medical-gradient" disabled={submitting}>
              {submitting ? "Enregistrement..." : editingRdv ? "Modifier le RDV" : "Créer le RDV"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RendezVousForm;
