import { useState, useEffect } from "react";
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
import type { PatientFilterCriteria } from "@/types/medical";

interface PatientFiltersProps {
  onFilterChange: (filters: PatientFilterCriteria) => void;
  activeFilters: PatientFilterCriteria;
}

const ALL_VALUE = "__all__";

const PatientFilters = ({ onFilterChange, activeFilters }: PatientFiltersProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [localFilters, setLocalFilters] = useState<PatientFilterCriteria>(activeFilters);

  useEffect(() => {
    setLocalFilters(activeFilters);
  }, [activeFilters]);

  const handleFilterChange = <K extends keyof PatientFilterCriteria>(
    key: K,
    value: PatientFilterCriteria[K]
  ) => {
    setLocalFilters((prev) => {
      const next = { ...prev };
      if (value === undefined || value === "") {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  };

  const applyFilters = () => {
    onFilterChange(localFilters);
    setIsOpen(false);
  };

  const clearFilters = () => {
    const emptyFilters: PatientFilterCriteria = {};
    setLocalFilters(emptyFilters);
    onFilterChange(emptyFilters);
  };

  const removeFilter = (key: keyof PatientFilterCriteria) => {
    const next = { ...activeFilters };
    delete next[key];
    setLocalFilters(next);
    onFilterChange(next);
  };

  const getActiveFilterCount = () => Object.keys(activeFilters).length;

  const getFilterLabel = (key: keyof PatientFilterCriteria, value: unknown) => {
    switch (key) {
      case "type":
        return `Type: ${String(value)}`;
      case "faculte":
        return `Faculté: ${String(value)}`;
      case "niveau":
        return `Niveau: ${String(value)}`;
      case "statut":
        return `Statut: ${String(value)}`;
      case "sexe":
        return `Sexe: ${String(value)}`;
      case "ageMin":
        return `Âge min: ${String(value)}`;
      case "ageMax":
        return `Âge max: ${String(value)}`;
      case "dateDebutConsultation":
        return value instanceof Date ? `Depuis: ${format(value, "dd/MM/yyyy")}` : "";
      case "dateFinConsultation":
        return value instanceof Date ? `Jusqu'à: ${format(value, "dd/MM/yyyy")}` : "";
      default:
        return "";
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Popover open={isOpen} onOpenChange={setIsOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" className="relative">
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
                      value={localFilters.type || ALL_VALUE}
                      onValueChange={(value) =>
                        handleFilterChange("type", value === ALL_VALUE ? undefined : value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_VALUE}>Tous</SelectItem>
                        <SelectItem value="etudiant">Étudiant</SelectItem>
                        <SelectItem value="enseignant">Enseignant</SelectItem>
                        <SelectItem value="ats">ATS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Statut</Label>
                    <Select
                      value={localFilters.statut || ALL_VALUE}
                      onValueChange={(value) =>
                        handleFilterChange("statut", value === ALL_VALUE ? undefined : value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_VALUE}>Tous</SelectItem>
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
                      value={localFilters.faculte || ALL_VALUE}
                      onValueChange={(value) =>
                        handleFilterChange("faculte", value === ALL_VALUE ? undefined : value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Toutes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_VALUE}>Toutes</SelectItem>
                        <SelectItem value="medecine">Médecine</SelectItem>
                        <SelectItem value="sciences">Sciences</SelectItem>
                        <SelectItem value="lettres">Lettres</SelectItem>
                        <SelectItem value="droit">Droit</SelectItem>
                        <SelectItem value="economie">Économie</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Sexe</Label>
                    <Select
                      value={localFilters.sexe || ALL_VALUE}
                      onValueChange={(value) =>
                        handleFilterChange("sexe", value === ALL_VALUE ? undefined : value)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_VALUE}>Tous</SelectItem>
                        <SelectItem value="masculin">Masculin</SelectItem>
                        <SelectItem value="feminin">Féminin</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="filter-age-min">Âge Min</Label>
                    <Input
                      id="filter-age-min"
                      type="number"
                      min={0}
                      max={150}
                      placeholder="18"
                      value={localFilters.ageMin ?? ""}
                      onChange={(e) =>
                        handleFilterChange("ageMin", e.target.value ? parseInt(e.target.value, 10) : undefined)
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="filter-age-max">Âge Max</Label>
                    <Input
                      id="filter-age-max"
                      type="number"
                      min={0}
                      max={150}
                      placeholder="65"
                      value={localFilters.ageMax ?? ""}
                      onChange={(e) =>
                        handleFilterChange("ageMax", e.target.value ? parseInt(e.target.value, 10) : undefined)
                      }
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Période de Consultation</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          className={cn(
                            "justify-start text-left font-normal",
                            !localFilters.dateDebutConsultation && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {localFilters.dateDebutConsultation
                            ? format(localFilters.dateDebutConsultation, "dd/MM/yy")
                            : "Début"}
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
                          type="button"
                          variant="outline"
                          className={cn(
                            "justify-start text-left font-normal",
                            !localFilters.dateFinConsultation && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {localFilters.dateFinConsultation
                            ? format(localFilters.dateFinConsultation, "dd/MM/yy")
                            : "Fin"}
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
                  <Button type="button" variant="outline" onClick={clearFilters} size="sm">
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Réinitialiser
                  </Button>
                  <Button type="button" onClick={applyFilters} size="sm" className="medical-gradient">
                    Appliquer
                  </Button>
                </div>
              </CardContent>
            </Card>
          </PopoverContent>
        </Popover>

        {getActiveFilterCount() > 0 && (
          <Button type="button" variant="ghost" onClick={clearFilters} size="sm">
            <RotateCcw className="w-4 h-4 mr-2" />
            Effacer tous
          </Button>
        )}
      </div>

      {getActiveFilterCount() > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(activeFilters).map(([key, value]) => (
            <Badge key={key} variant="secondary" className="flex items-center space-x-1 px-2 py-1">
              <span className="text-xs">{getFilterLabel(key as keyof PatientFilterCriteria, value)}</span>
              <button
                type="button"
                aria-label={`Supprimer le filtre ${key}`}
                onClick={() => removeFilter(key as keyof PatientFilterCriteria)}
                className="ml-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full p-0.5"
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
