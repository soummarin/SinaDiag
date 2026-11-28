import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CalendarIcon, User } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, isValid, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Patient } from "@/types/medical";

export type PatientFormValues = Omit<Patient, "id" | "derniereConsultation"> & {
  derniereConsultation?: string;
};

interface PatientFormProps {
  onSubmit: (patientData: PatientFormValues) => void | Promise<void>;
  onCancel: () => void;
  initialData?: Partial<Patient> | null;
  isEditing?: boolean;
}

function parseDateValue(val?: string | Date | null): Date | undefined {
  if (!val) return undefined;
  if (val instanceof Date) return isValid(val) ? val : undefined;
  const parsed = parseISO(String(val));
  if (isValid(parsed)) return parsed;
  const fallback = new Date(String(val));
  return isValid(fallback) ? fallback : undefined;
}

function computeAgeFromDate(dob?: Date): number | undefined {
  if (!dob || !isValid(dob)) return undefined;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, Math.min(150, age));
}

function normalizeType(t?: string): string {
  if (!t) return "etudiant";
  return t.toLowerCase() === "étudiant" ? "etudiant" : t.toLowerCase();
}

const buildInitialState = (initialData?: Partial<Patient> | null) => ({
  nom: initialData?.nom || "",
  prenom: initialData?.prenom || "",
  age: initialData?.age ?? ("" as number | ""),
  dateNaissance: parseDateValue(initialData?.dateNaissance),
  sexe: initialData?.sexe || "",
  cin: initialData?.cin || "",
  telephone: initialData?.telephone || "",
  email: initialData?.email || "",
  adresse: initialData?.adresse || "",
  statut: initialData?.statut || "Actif",
  type: normalizeType(initialData?.type),
  faculte: initialData?.faculte || initialData?.faculté || "",
  niveau: initialData?.niveau || "",
  departement: initialData?.departement || initialData?.département || "",
  grade: initialData?.grade || "",
  service: initialData?.service || "",
  poste: initialData?.poste || "",
  antecedentsMedicaux: initialData?.antecedentsMedicaux || "",
  allergies: initialData?.allergies || "",
  medicamentsActuels: initialData?.medicamentsActuels || "",
  contactUrgence: initialData?.contactUrgence || "",
  assuranceMedicale: initialData?.assuranceMedicale || "",
});

const PatientForm = ({ onSubmit, onCancel, initialData, isEditing = false }: PatientFormProps) => {
  const [formData, setFormData] = useState(() => buildInitialState(initialData));
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setFormData(buildInitialState(initialData));
  }, [initialData]);

  const handleChange = <K extends keyof typeof formData>(field: K, value: (typeof formData)[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleDateSelect = (date: Date | undefined) => {
    const calculatedAge = computeAgeFromDate(date);
    setFormData((prev) => ({
      ...prev,
      dateNaissance: date,
      age: calculatedAge ?? prev.age,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.nom.trim() || !formData.prenom.trim()) {
      toast.error("Nom et prénom requis");
      return;
    }
    if (!formData.sexe) {
      toast.error("Veuillez sélectionner le sexe du patient");
      return;
    }
    if (!formData.type) {
      toast.error("Veuillez sélectionner le type du patient");
      return;
    }

    const parsedAge =
      typeof formData.age === "number"
        ? formData.age
        : formData.age !== ""
          ? parseInt(String(formData.age), 10)
          : computeAgeFromDate(formData.dateNaissance);

    setSubmitting(true);
    try {
      await onSubmit({
        nom: formData.nom.trim(),
        prenom: formData.prenom.trim(),
        age: Number.isFinite(parsedAge) ? parsedAge : null,
        dateNaissance: formData.dateNaissance ? format(formData.dateNaissance, "yyyy-MM-dd") : null,
        sexe: formData.sexe,
        cin: formData.cin.trim(),
        telephone: formData.telephone.trim(),
        email: formData.email.trim(),
        adresse: formData.adresse.trim(),
        statut: formData.statut,
        type: formData.type,
        faculte: formData.faculte || null,
        niveau: formData.niveau || null,
        departement: formData.departement || null,
        grade: formData.grade || null,
        service: formData.service || null,
        poste: formData.poste || null,
        antecedentsMedicaux: formData.antecedentsMedicaux,
        allergies: formData.allergies,
        medicamentsActuels: formData.medicamentsActuels,
        contactUrgence: formData.contactUrgence,
        assuranceMedicale: formData.assuranceMedicale,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <User className="w-5 h-5" />
            <span>Informations Personnelles</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nom">Nom *</Label>
              <Input
                id="nom"
                value={formData.nom}
                onChange={(e) => handleChange("nom", e.target.value)}
                placeholder="Nom de famille"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prenom">Prénom *</Label>
              <Input
                id="prenom"
                value={formData.prenom}
                onChange={(e) => handleChange("prenom", e.target.value)}
                placeholder="Prénom"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2 md:col-span-2">
              <Label>Date de Naissance</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.dateNaissance && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.dateNaissance ? format(formData.dateNaissance, "dd/MM/yyyy") : "Sélectionner une date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.dateNaissance}
                    onSelect={handleDateSelect}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label htmlFor="age">Âge</Label>
              <Input
                id="age"
                type="number"
                min={0}
                max={150}
                value={formData.age}
                onChange={(e) => handleChange("age", e.target.value ? Number(e.target.value) : "")}
                placeholder="ex: 24"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cin">CIN</Label>
              <Input
                id="cin"
                value={formData.cin}
                onChange={(e) => handleChange("cin", e.target.value)}
                placeholder="Numéro CIN"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
            <div className="space-y-2">
              <Label>Sexe *</Label>
              <RadioGroup
                value={formData.sexe}
                onValueChange={(value) => handleChange("sexe", value)}
                className="flex space-x-6 pt-1"
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="masculin" id="masculin" />
                  <Label htmlFor="masculin">Masculin</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="feminin" id="feminin" />
                  <Label htmlFor="feminin">Féminin</Label>
                </div>
              </RadioGroup>
            </div>
            <div className="space-y-2">
              <Label>Statut dossier</Label>
              <Select value={formData.statut} onValueChange={(value) => handleChange("statut", value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Actif">Actif</SelectItem>
                  <SelectItem value="En suivi">En suivi</SelectItem>
                  <SelectItem value="Inactif">Inactif</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="telephone">Téléphone *</Label>
              <Input
                id="telephone"
                type="tel"
                value={formData.telephone}
                onChange={(e) => handleChange("telephone", e.target.value)}
                placeholder="06XXXXXXXX"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleChange("email", e.target.value)}
                placeholder="email@exemple.com"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="adresse">Adresse</Label>
            <Textarea
              id="adresse"
              value={formData.adresse}
              onChange={(e) => handleChange("adresse", e.target.value)}
              placeholder="Adresse complète"
              rows={2}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statut Universitaire</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Type *</Label>
            <Select value={formData.type} onValueChange={(value) => handleChange("type", value)}>
              <SelectTrigger>
                <SelectValue placeholder="Sélectionner le type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="etudiant">Étudiant</SelectItem>
                <SelectItem value="enseignant">Enseignant</SelectItem>
                <SelectItem value="ats">Personnel ATS</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {formData.type === "etudiant" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Faculté</Label>
                <Select value={formData.faculte} onValueChange={(value) => handleChange("faculte", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner la faculté" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="medecine">Médecine</SelectItem>
                    <SelectItem value="sciences">Sciences</SelectItem>
                    <SelectItem value="lettres">Lettres</SelectItem>
                    <SelectItem value="droit">Droit</SelectItem>
                    <SelectItem value="economie">Économie</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Niveau</Label>
                <Select value={formData.niveau} onValueChange={(value) => handleChange("niveau", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner le niveau" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="premiere-annee">1ère année</SelectItem>
                    <SelectItem value="deuxieme-annee">2ème année</SelectItem>
                    <SelectItem value="troisieme-annee">3ème année</SelectItem>
                    <SelectItem value="quatrieme-annee">4ème année</SelectItem>
                    <SelectItem value="cinquieme-annee">5ème année</SelectItem>
                    <SelectItem value="sixieme-annee">6ème année</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {formData.type === "enseignant" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Département</Label>
                <Input
                  value={formData.departement}
                  onChange={(e) => handleChange("departement", e.target.value)}
                  placeholder="Département"
                />
              </div>
              <div className="space-y-2">
                <Label>Grade</Label>
                <Select value={formData.grade} onValueChange={(value) => handleChange("grade", value)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Sélectionner le grade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="professeur">Professeur</SelectItem>
                    <SelectItem value="maitre-conferences">Maître de Conférences</SelectItem>
                    <SelectItem value="assistant">Assistant</SelectItem>
                    <SelectItem value="vacataire">Vacataire</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {formData.type === "ats" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Service</Label>
                <Input
                  value={formData.service}
                  onChange={(e) => handleChange("service", e.target.value)}
                  placeholder="Service"
                />
              </div>
              <div className="space-y-2">
                <Label>Poste</Label>
                <Input
                  value={formData.poste}
                  onChange={(e) => handleChange("poste", e.target.value)}
                  placeholder="Poste occupé"
                />
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Informations Médicales</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="antecedentsMedicaux">Antécédents Médicaux</Label>
            <Textarea
              id="antecedentsMedicaux"
              value={formData.antecedentsMedicaux}
              onChange={(e) => handleChange("antecedentsMedicaux", e.target.value)}
              placeholder="Antécédents médicaux du patient"
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="allergies">Allergies</Label>
            <Textarea
              id="allergies"
              value={formData.allergies}
              onChange={(e) => handleChange("allergies", e.target.value)}
              placeholder="Allergies connues"
              rows={2}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="medicamentsActuels">Médicaments Actuels</Label>
            <Textarea
              id="medicamentsActuels"
              value={formData.medicamentsActuels}
              onChange={(e) => handleChange("medicamentsActuels", e.target.value)}
              placeholder="Médicaments en cours"
              rows={2}
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="contactUrgence">Contact d'Urgence</Label>
              <Input
                id="contactUrgence"
                value={formData.contactUrgence}
                onChange={(e) => handleChange("contactUrgence", e.target.value)}
                placeholder="Nom et téléphone"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="assuranceMedicale">Assurance Médicale</Label>
              <Input
                id="assuranceMedicale"
                value={formData.assuranceMedicale}
                onChange={(e) => handleChange("assuranceMedicale", e.target.value)}
                placeholder="Numéro d'assurance"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end space-x-4 pt-4">
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" className="medical-gradient" disabled={submitting}>
          {submitting ? "Enregistrement..." : isEditing ? "Modifier Patient" : "Créer Patient"}
        </Button>
      </div>
    </form>
  );
};

export default PatientForm;
