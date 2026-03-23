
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
import { CalendarIcon, Clock, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface RendezVousFormProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (rdvData: any) => void;
  editingRdv?: any;
}

const RendezVousForm = ({ isOpen, onClose, onSubmit, editingRdv }: RendezVousFormProps) => {
  const [formData, setFormData] = useState({
    patient: editingRdv?.patient || "",
    patientId: editingRdv?.patientId || "",
    type: editingRdv?.type || "",
    date: editingRdv?.date ? new Date(editingRdv.date) : undefined,
    heure: editingRdv?.heure || "",
    duree: editingRdv?.duree || "30 min",
    medecin: editingRdv?.medecin || "",
    cabinet: editingRdv?.cabinet || "",
    motif: editingRdv?.motif || "",
    telephone: editingRdv?.telephone || "",
    email: editingRdv?.email || "",
    notes: editingRdv?.notes || "",
    statut: editingRdv?.statut || "Programmé"
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...formData,
      date: formData.date ? format(formData.date, "yyyy-MM-dd") : "",
      id: editingRdv?.id || `RDV${String(Math.floor(Math.random() * 1000)).padStart(3, '0')}`
    });
    onClose();
  };

  const typeOptions = [
    "Consultation générale",
    "Bilan de santé", 
    "Consultation urgente",
    "Suivi spécialisé",
    "Consultation préventive"
  ];

  const medecinOptions = [
    "Dr. Hassan Alami",
    "Dr. Fatima Zarrouk", 
    "Dr. Said Benjelloun",
    "Dr. Rachid Tahiri"
  ];

  const cabinetOptions = [
    "Cabinet 1",
    "Cabinet 2",
    "Cabinet 3",
    "Salle d'urgence"
  ];

  const heureOptions = [
    "08:00", "08:30", "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
    "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30"
  ];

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
          {/* Informations Patient */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="w-5 h-5" />
                <span>Informations Patient</span>
              </CardTitle>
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
                  <Label htmlFor="telephone">Téléphone</Label>
                  <Input
                    id="telephone"
                    value={formData.telephone}
                    onChange={(e) => setFormData({...formData, telephone: e.target.value})}
                    placeholder="0612345678"
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    placeholder="patient@email.com"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Détails du Rendez-vous */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="w-5 h-5" />
                <span>Détails du Rendez-vous</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="type">Type de consultation *</Label>
                <Select 
                  value={formData.type} 
                  onValueChange={(value) => setFormData({...formData, type: value})}
                >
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

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Date *</Label>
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
                        {formData.date ? format(formData.date, "PPP", { locale: fr }) : "Sélectionner"}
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
                  <Label htmlFor="heure">Heure *</Label>
                  <Select 
                    value={formData.heure} 
                    onValueChange={(value) => setFormData({...formData, heure: value})}
                  >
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
                  <Label htmlFor="duree">Durée</Label>
                  <Select 
                    value={formData.duree} 
                    onValueChange={(value) => setFormData({...formData, duree: value})}
                  >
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

              <div className="grid grid-cols-2 gap-4">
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
                <div>
                  <Label htmlFor="cabinet">Cabinet</Label>
                  <Select 
                    value={formData.cabinet} 
                    onValueChange={(value) => setFormData({...formData, cabinet: value})}
                  >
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
                <Label htmlFor="statut">Statut</Label>
                <Select 
                  value={formData.statut} 
                  onValueChange={(value) => setFormData({...formData, statut: value})}
                >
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

          {/* Motif et Notes */}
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
                  onChange={(e) => setFormData({...formData, motif: e.target.value})}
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
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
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
            <Button type="submit" className="medical-gradient">
              {editingRdv ? "Modifier" : "Créer"} le RDV
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default RendezVousForm;
