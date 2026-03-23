
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, Pill, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface Medicament {
  nom: string;
  posologie: string;
  duree: string;
}

interface OrdonnanceFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (ordonnanceData: any) => void;
  editingOrdonnance?: any;
}

const OrdonnanceForm = ({ isOpen, onClose, onSubmit, editingOrdonnance }: OrdonnanceFormProps) => {
  const [formData, setFormData] = useState({
    patient: editingOrdonnance?.patient || "",
    patientId: editingOrdonnance?.patientId || "",
    medecin: editingOrdonnance?.medecin || "",
    date: editingOrdonnance?.date ? new Date(editingOrdonnance.date) : new Date(),
    diagnostic: editingOrdonnance?.diagnostic || "",
    instructions: editingOrdonnance?.instructions || "",
    duree: editingOrdonnance?.duree || "",
    statut: editingOrdonnance?.statut || "Active",
    medicaments: editingOrdonnance?.medicaments || [{ nom: "", posologie: "", duree: "" }]
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      date: format(formData.date, "yyyy-MM-dd"),
      id: editingOrdonnance?.id || `ORD${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`
    });
    onClose();
  };

  const addMedicament = () => {
    setFormData({
      ...formData,
      medicaments: [...formData.medicaments, { nom: "", posologie: "", duree: "" }]
    });
  };

  const removeMedicament = (index: number) => {
    const newMedicaments = formData.medicaments.filter((_, i) => i !== index);
    setFormData({ ...formData, medicaments: newMedicaments });
  };

  const updateMedicament = (index: number, field: string, value: string) => {
    const newMedicaments = [...formData.medicaments];
    newMedicaments[index] = { ...newMedicaments[index], [field]: value };
    setFormData({ ...formData, medicaments: newMedicaments });
  };

  const medecinOptions = [
    "Dr. Hassan Alami",
    "Dr. Fatima Zarrouk", 
    "Dr. Said Benjelloun",
    "Dr. Rachid Tahiri"
  ];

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
    "Magnésium 300mg"
  ];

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
          {/* Informations Patient & Médecin */}
          <Card>
            <CardHeader>
              <CardTitle>Informations Générales</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="medecin">Médecin prescripteur *</Label>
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
                <div>
                  <Label>Date de prescription *</Label>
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
                        onSelect={(date) => setFormData({...formData, date: date || new Date()})}
                        initialFocus
                        className="pointer-events-auto"
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="duree">Durée du traitement</Label>
                  <Input
                    id="duree"
                    value={formData.duree}
                    onChange={(e) => setFormData({...formData, duree: e.target.value})}
                    placeholder="ex: 7 jours, 30 jours"
                  />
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

          {/* Diagnostic */}
          <Card>
            <CardHeader>
              <CardTitle>Diagnostic</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={formData.diagnostic}
                onChange={(e) => setFormData({...formData, diagnostic: e.target.value})}
                placeholder="Diagnostic médical..."
                rows={3}
                required
              />
            </CardContent>
          </Card>

          {/* Médicaments */}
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
                <div key={index} className="grid grid-cols-12 gap-4 items-end p-4 border rounded-lg">
                  <div className="col-span-5">
                    <Label>Médicament</Label>
                    <Input
                      value={med.nom}
                      onChange={(e) => updateMedicament(index, 'nom', e.target.value)}
                      placeholder="Nom du médicament"
                      list={`medicaments-${index}`}
                    />
                    <datalist id={`medicaments-${index}`}>
                      {medicamentsSuggestions.map((suggestion) => (
                        <option key={suggestion} value={suggestion} />
                      ))}
                    </datalist>
                  </div>
                  <div className="col-span-4">
                    <Label>Posologie</Label>
                    <Input
                      value={med.posologie}
                      onChange={(e) => updateMedicament(index, 'posologie', e.target.value)}
                      placeholder="ex: 1 cp x 3/jour"
                    />
                  </div>
                  <div className="col-span-2">
                    <Label>Durée</Label>
                    <Input
                      value={med.duree}
                      onChange={(e) => updateMedicament(index, 'duree', e.target.value)}
                      placeholder="ex: 7 jours"
                    />
                  </div>
                  <div className="col-span-1">
                    {formData.medicaments.length > 1 && (
                      <Button 
                        type="button" 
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

          {/* Instructions */}
          <Card>
            <CardHeader>
              <CardTitle>Instructions Spéciales</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea
                value={formData.instructions}
                onChange={(e) => setFormData({...formData, instructions: e.target.value})}
                placeholder="Instructions particulières, précautions, conseils..."
                rows={3}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end space-x-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Annuler
            </Button>
            <Button type="submit" className="medical-gradient">
              {editingOrdonnance ? "Modifier" : "Créer"} l'Ordonnance
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default OrdonnanceForm;
