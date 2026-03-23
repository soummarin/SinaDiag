
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, X, Filter, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface FilterCriteria {
  type?: string;
  faculte?: string;
  niveau?: string;
  statut?: string;
  sexe?: string;
  ageMin?: number;
  ageMax?: number;
  dateDebutConsultation?: Date;
  dateFinConsultation?: Date;
}

interface PatientFiltersProps {
  onFilterChange: (filters: FilterCriteria) => void;
  activeFilters: FilterCriteria;
}

const PatientFilters = ({ onFilterChange, activeFilters }: PatientFiltersProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localFilters, setLocalFilters] = useState<FilterCriteria>(activeFilters);

  const handleFilterChange = (key: keyof FilterCriteria, value: any) => {
    const newFilters = { ...localFilters, [key]: value };
    setLocalFilters(newFilters);
  };

  const applyFilters = () => {
    onFilterChange(localFilters);
    setIsOpen(false);
  };

  const clearFilters = () => {
    const emptyFilters: FilterCriteria = {};
    setLocalFilters(emptyFilters);
    onFilterChange(emptyFilters);
  };

  const removeFilter = (key: keyof FilterCriteria) => {
    const newFilters = { ...localFilters };
    delete newFilters[key];
    setLocalFilters(newFilters);
    onFilterChange(newFilters);
  };

  const getActiveFilterCount = () => {
    return Object.keys(activeFilters).length;
  };

  const getFilterLabel = (key: keyof FilterCriteria, value: any) => {
    switch (key) {
      case 'type':
        return `Type: ${value}`;
      case 'faculte':
        return `Faculté: ${value}`;
      case 'niveau':
        return `Niveau: ${value}`;
      case 'statut':
        return `Statut: ${value}`;
      case 'sexe':
        return `Sexe: ${value}`;
      case 'ageMin':
        return `Âge min: ${value}`;
      case 'ageMax':
        return `Âge max: ${value}`;
      case 'dateDebutConsultation':
        return `Depuis: ${format(value, 'dd/MM/yyyy')}`;
      case 'dateFinConsultation':
        return `Jusqu'à: ${format(value, 'dd/MM/yyyy')}`;
      default:
        return '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className="relative">
              <Filter className="w-4 h-4 mr-2" />
              Filtres Avancés
              {getActiveFilterCount() > 0 && (
                <Badge className="ml-2 px-1.5 py-0.5 text-xs bg-medical-500 text-white">
                  {getActiveFilterCount()}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-96 p-0" align="start">
            <Card className="border-0 shadow-none">
              <CardHeader className="pb-4">
                <CardTitle className="text-lg">Filtres Avancés</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select
                      value={localFilters.type || ""}
                      onValueChange={(value) => handleFilterChange("type", value || undefined)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Tous</SelectItem>
                        <SelectItem value="étudiant">Étudiant</SelectItem>
                        <SelectItem value="enseignant">Enseignant</SelectItem>
                        <SelectItem value="ats">ATS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Statut</Label>
                    <Select
                      value={localFilters.statut || ""}
                      onValueChange={(value) => handleFilterChange("statut", value || undefined)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Tous</SelectItem>
                        <SelectItem value="Actif">Actif</SelectItem>
                        <SelectItem value="En suivi">En suivi</SelectItem>
                        <SelectItem value="Inactif">Inactif</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Faculté</Label>
                    <Select
                      value={localFilters.faculte || ""}
                      onValueChange={(value) => handleFilterChange("faculte", value || undefined)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Toutes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Toutes</SelectItem>
                        <SelectItem value="Médecine">Médecine</SelectItem>
                        <SelectItem value="Sciences">Sciences</SelectItem>
                        <SelectItem value="Lettres">Lettres</SelectItem>
                        <SelectItem value="Droit">Droit</SelectItem>
                        <SelectItem value="Économie">Économie</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Sexe</Label>
                    <Select
                      value={localFilters.sexe || ""}
                      onValueChange={(value) => handleFilterChange("sexe", value || undefined)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Tous</SelectItem>
                        <SelectItem value="masculin">Masculin</SelectItem>
                        <SelectItem value="feminin">Féminin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Âge Min</Label>
                    <Input
                      type="number"
                      placeholder="18"
                      value={localFilters.ageMin || ""}
                      onChange={(e) => handleFilterChange("ageMin", e.target.value ? parseInt(e.target.value) : undefined)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Âge Max</Label>
                    <Input
                      type="number"
                      placeholder="65"
                      value={localFilters.ageMax || ""}
                      onChange={(e) => handleFilterChange("ageMax", e.target.value ? parseInt(e.target.value) : undefined)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Période de Consultation</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "justify-start text-left font-normal",
                            !localFilters.dateDebutConsultation && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {localFilters.dateDebutConsultation ? (
                            format(localFilters.dateDebutConsultation, "dd/MM")
                          ) : (
                            "Début"
                          )}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={localFilters.dateDebutConsultation}
                          onSelect={(date) => handleFilterChange("dateDebutConsultation", date)}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "justify-start text-left font-normal",
                            !localFilters.dateFinConsultation && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {localFilters.dateFinConsultation ? (
                            format(localFilters.dateFinConsultation, "dd/MM")
                          ) : (
                            "Fin"
                          )}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={localFilters.dateFinConsultation}
                          onSelect={(date) => handleFilterChange("dateFinConsultation", date)}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                <div className="flex justify-between pt-4">
                  <Button variant="outline" onClick={clearFilters} size="sm">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Réinitialiser
                  </Button>
                  <Button onClick={applyFilters} size="sm" className="medical-gradient">
                    Appliquer
                  </Button>
                </div>
              </CardContent>
            </Card>
          </PopoverContent>
        </Popover>

        {getActiveFilterCount() > 0 && (
          <Button variant="ghost" onClick={clearFilters} size="sm">
            <RotateCcw className="w-4 h-4 mr-2" />
            Effacer tous
          </Button>
        )}
      </div>

      {getActiveFilterCount() > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(activeFilters).map(([key, value]) => (
            <Badge
              key={key}
              variant="secondary"
              className="flex items-center space-x-1 px-2 py-1"
            >
              <span className="text-xs">{getFilterLabel(key as keyof FilterCriteria, value)}</span>
              <button
                onClick={() => removeFilter(key as keyof FilterCriteria)}
                className="ml-1 hover:bg-gray-200 rounded-full p-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
};

export default PatientFilters;
