
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExamenFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (examenData: any) => void;
  editingExamen?: any;
}

const ExamenForm = ({ isOpen, onClose, onSubmit, editingExamen }: ExamenFormProps) => {
  const [formData, setFormData] = useState({
    patient: editingExamen?.patient || "",
    patientId: editingExamen?.patientId || "",
    type: editingExamen?.type || "",
    categorie: editingExamen?.categorie || "",
    date: editingExamen?.date ? new Date(editingExamen.date) : undefined,
    medecin: editingExamen?.medecin || "",
    diagnostic: editingExamen?.diagnostic || "",
    orientation: editingExamen?.orientation || "",
    urgence: editingExamen?.urgence || "Normal",
    statut: editingExamen?.statut || "En attente"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      date: formData.date ? format(formData.date, "yyyy-MM-dd") : "",
      id: editingExamen?.id || `EX${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`
    });
    onClose();
  };

  const typeOptions = [
    { value: "clinique", label: "Clinique" },
    { value: "paraclinique", label: "Paraclinique" },
    { value: "orientation", label: "Orientation" },
    { value: "evacuation", label: "Évacuation" }
  ];

  const categorieOptions = {
    clinique: ["Consultation générale", "Consultation spécialisée", "Bilan de santé"],
    paraclinique: ["Analyse sanguine", "Radiographie", "ECG", "Échographie"],
    orientation: ["Spécialiste cardiologue", "Spécialiste neurologue", "Spécialiste endocrinologue"],
    evacuation: ["Urgence hospitalière", "Transfert spécialisé"]
  };

  const medecinOptions = [
    "Dr. Hassan Alami",
    "Dr. Fatima Zarrouk", 
    "Dr. Said Benjelloun",
    "Dr. Rachid Tahiri"
  ];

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
              {/* Patient */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="patient">Patient *</Label>
                  <Input
                    id="patient"
                    value={formData.patient}
                    onChange={(e) => setFormData({...formData, patient: e.target.value})}
                    placeholder="Nom complet du patient"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="patientId">ID Patient *</Label>
                  <Input
                    id="patientId"
                    value={formData.patientId}
                    onChange={(e) => setFormData({...formData, patientId: e.target.value})}
                    placeholder="P001"
                    required
                  />
                </div>
              </div>

              {/* Type et Catégorie */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="type">Type d'examen *</Label>
                  <Select 
                    value={formData.type} 
                    onValueChange={(value) => setFormData({...formData, type: value, categorie: ""})}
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
                  <Label htmlFor="categorie">Catégorie *</Label>
                  <Select 
                    value={formData.categorie} 
                    onValueChange={(value) => setFormData({...formData, categorie: value})}
                    disabled={!formData.type}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner la catégorie" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {formData.type && categorieOptions[formData.type as keyof typeof categorieOptions]?.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Date et Médecin */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Date d'examen *</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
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
                        onSelect={(date) => setFormData({...formData, date})}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                <div>
                  <Label htmlFor="medecin">Médecin *</Label>
                  <Select 
                    value={formData.medecin} 
                    onValueChange={(value) => setFormData({...formData, medecin: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Sélectionner le médecin" />
                    </SelectTrigger>
                    <SelectContent className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                      {medecinOptions.map((medecin) => (
                        <SelectItem key={medecin} value={medecin}>
                          {medecin}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Urgence et Statut */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="urgence">Niveau d'urgence</Label>
                  <Select 
                    value={formData.urgence} 
                    onValueChange={(value) => setFormData({...formData, urgence: value})}
                  >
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
                  <Label htmlFor="statut">Statut</Label>
                  <Select 
                    value={formData.statut} 
                    onValueChange={(value) => setFormData({...formData, statut: value})}
                  >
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

              {/* Diagnostic */}
              <div>
                <Label htmlFor="diagnostic">Diagnostic *</Label>
                <Textarea
                  id="diagnostic"
                  value={formData.diagnostic}
                  onChange={(e) => setFormData({...formData, diagnostic: e.target.value})}
                  placeholder="Décrivez le diagnostic..."
                  rows={3}
                  required
                />
              </div>

              {/* Orientation */}
              <div>
                <Label htmlFor="orientation">Orientation/Recommandations *</Label>
                <Textarea
                  id="orientation"
                  value={formData.orientation}
                  onChange={(e) => setFormData({...formData, orientation: e.target.value})}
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
            <Button type="submit" className="medical-gradient">
              {editingExamen ? "Modifier" : "Créer"} l'Examen
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ExamenForm;
