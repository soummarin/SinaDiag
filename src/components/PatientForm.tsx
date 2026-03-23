
import { useState } from "react";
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
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface PatientFormProps {
  onSubmit: (patientData: any) => void;
  onCancel: () => void;
  initialData?: any;
  isEditing?: boolean;
}

const PatientForm = ({ onSubmit, onCancel, initialData, isEditing = false }: PatientFormProps) => {
  const [formData, setFormData] = useState({
    nom: initialData?.nom || "",
    prenom: initialData?.prenom || "",
    dateNaissance: initialData?.dateNaissance || null,
    sexe: initialData?.sexe || "",
    cin: initialData?.cin || "",
    telephone: initialData?.telephone || "",
    email: initialData?.email || "",
    adresse: initialData?.adresse || "",
    type: initialData?.type || "",
    faculte: initialData?.faculte || "",
    niveau: initialData?.niveau || "",
    département: initialData?.département || "",
    grade: initialData?.grade || "",
    service: initialData?.service || "",
    poste: initialData?.poste || "",
    antecedentsMedicaux: initialData?.antecedentsMedicaux || "",
    allergies: initialData?.allergies || "",
    medicamentsActuels: initialData?.medicamentsActuels || "",
    contactUrgence: initialData?.contactUrgence || "",
    assuranceMedicale: initialData?.assuranceMedicale || ""
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(formData);
  };

  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Date de Naissance *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !formData.dateNaissance && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {formData.dateNaissance ? (
                      format(formData.dateNaissance, "dd/MM/yyyy")
                    ) : (
                      <span>Sélectionner une date</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={formData.dateNaissance}
                    onSelect={(date) => handleChange("dateNaissance", date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Sexe *</Label>
              <RadioGroup
                value={formData.sexe}
                onValueChange={(value) => handleChange("sexe", value)}
                className="flex space-x-4"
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
              <Label htmlFor="cin">CIN</Label>
              <Input
                id="cin"
                value={formData.cin}
                onChange={(e) => handleChange("cin", e.target.value)}
                placeholder="Numéro CIN"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="telephone">Téléphone *</Label>
              <Input
                id="telephone"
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
                <Label>Faculté *</Label>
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
                <Label>Niveau *</Label>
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
                <Label>Département *</Label>
                <Input
                  value={formData.département}
                  onChange={(e) => handleChange("département", e.target.value)}
                  placeholder="Département"
                />
              </div>
              <div className="space-y-2">
                <Label>Grade *</Label>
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
                <Label>Service *</Label>
                <Input
                  value={formData.service}
                  onChange={(e) => handleChange("service", e.target.value)}
                  placeholder="Service"
                />
              </div>
              <div className="space-y-2">
                <Label>Poste *</Label>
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
        <Button type="submit" className="medical-gradient">
          {isEditing ? "Modifier" : "Créer"} Patient
        </Button>
      </div>
    </form>
  );
};

export default PatientForm;
