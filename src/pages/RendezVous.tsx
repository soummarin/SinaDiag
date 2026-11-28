import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Search,
  Plus,
  Filter,
  Calendar as CalendarIcon,
  Clock,
  User,
  MapPin,
  Phone,
  Mail,
  CheckCircle,
  XCircle,
  AlertCircle,
  Edit,
  Trash2,
  MoreVertical,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import RendezVousForm, { type RendezVousFormPayload } from "@/components/RendezVousForm";
import { toast } from "sonner";
import { format } from "date-fns";
import { fr } from "date-fns/locale";
import { apiFetch, ApiError } from "@/lib/api";
import type { Patient, RendezVous as RendezVousType } from "@/types/medical";

const ALL_VALUE = "__all__";

const RendezVous = () => {
  const location = useLocation();
  const navState = location.state as { prefillPatient?: Patient } | null;

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<"selected" | "today" | "all">("all");
  const [statutFilter, setStatutFilter] = useState(ALL_VALUE);
  const [typeFilter, setTypeFilter] = useState(ALL_VALUE);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRdv, setEditingRdv] = useState<RendezVousType | null>(null);
  const [prefillPatient, setPrefillPatient] = useState<Patient | null>(null);

  const { user } = useAuth();
  const [rendezVousData, setRendezVousData] = useState<RendezVousType[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const defaultMedecin = user
    ? `Dr. ${user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.full_name || ""}`.trim()
    : "";

  const fetchRdv = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const [rdvs, pts] = await Promise.all([
        apiFetch<RendezVousType[]>(`/api/dynamic/rendezvous?doctor_id=${encodeURIComponent(user.id)}`),
        apiFetch<Patient[]>(`/api/patients?doctor_id=${encodeURIComponent(user.id)}`).catch(() => []),
      ]);
      setRendezVousData(rdvs);
      setPatients(pts);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de charger les rendez-vous.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchRdv();
  }, [fetchRdv]);

  useEffect(() => {
    if (navState?.prefillPatient) {
      setPrefillPatient(navState.prefillPatient);
      setEditingRdv(null);
      setIsFormOpen(true);
    }
  }, [navState]);

  const todayIso = format(new Date(), "yyyy-MM-dd");
  const selectedIso = format(selectedDate, "yyyy-MM-dd");

  const todayRdvCount = useMemo(
    () => rendezVousData.filter((rdv) => rdv.date === todayIso).length,
    [rendezVousData, todayIso]
  );

  const appointmentDates = useMemo(() => {
    return rendezVousData
      .map((r) => {
        const d = new Date(`${r.date}T00:00:00`);
        return Number.isNaN(d.getTime()) ? null : d;
      })
      .filter((d): d is Date => d !== null);
  }, [rendezVousData]);

  const filteredRdv = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return rendezVousData
      .filter((rdv) => {
        const matchesDate =
          viewMode === "all"
            ? true
            : viewMode === "today"
              ? rdv.date === todayIso
              : rdv.date === selectedIso;
        const matchesSearch =
          !q ||
          (rdv.patient || "").toLowerCase().includes(q) ||
          (rdv.motif || "").toLowerCase().includes(q) ||
          (rdv.medecin || "").toLowerCase().includes(q);
        const matchesStatut = statutFilter === ALL_VALUE || rdv.statut === statutFilter;
        const matchesType = typeFilter === ALL_VALUE || rdv.type === typeFilter;
        return matchesDate && matchesSearch && matchesStatut && matchesType;
      })
      .sort((a, b) => `${a.date} ${a.heure}`.localeCompare(`${b.date} ${b.heure}`));
  }, [rendezVousData, viewMode, todayIso, selectedIso, searchTerm, statutFilter, typeFilter]);

  const getStatutBadge = (statut: string) => {
    const colors: Record<string, string> = {
      Confirmé: "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300",
      "En attente": "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
      Annulé: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
      Programmé: "bg-medical-100 text-medical-700 dark:bg-sky-900/40 dark:text-sky-300",
      Terminé: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200",
    };
    return colors[statut] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const getStatutIcon = (statut: string) => {
    switch (statut) {
      case "Confirmé":
        return <CheckCircle className="w-4 h-4" />;
      case "Annulé":
        return <XCircle className="w-4 h-4" />;
      case "En attente":
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <CalendarIcon className="w-4 h-4" />;
    }
  };

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      "Consultation générale": "border-l-blue-400",
      "Bilan de santé": "border-l-green-400",
      "Consultation urgente": "border-l-red-400",
      "Suivi spécialisé": "border-l-purple-400",
      "Consultation préventive": "border-l-yellow-400",
    };
    return colors[type] || "border-l-slate-400";
  };

  const handleNewRdv = () => {
    setEditingRdv(null);
    setPrefillPatient(null);
    setIsFormOpen(true);
  };

  const handleEditRdv = (rdv: RendezVousType) => {
    setEditingRdv(rdv);
    setPrefillPatient(null);
    setIsFormOpen(true);
  };

  const handleSubmitRdv = async (rdvData: RendezVousFormPayload) => {
    try {
      const data = editingRdv
        ? await apiFetch<RendezVousType>(`/api/dynamic/rendezvous/${editingRdv.id}`, {
            method: "PUT",
            body: rdvData,
          })
        : await apiFetch<RendezVousType>("/api/dynamic/rendezvous", {
            method: "POST",
            body: rdvData,
          });

      if (editingRdv) {
        setRendezVousData((prev) => prev.map((r) => (r.id === data.id ? data : r)));
      } else {
        setRendezVousData((prev) => [data, ...prev]);
      }
      setIsFormOpen(false);
      setPrefillPatient(null);
      toast.success(editingRdv ? `Rendez-vous ${data.id} modifié.` : `Rendez-vous ${data.id} créé.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible d'enregistrer le rendez-vous.";
      toast.error(msg);
    }
  };

  const updateRdvStatus = async (rdvId: string, statut: string, title: string) => {
    try {
      const rdv = rendezVousData.find((r) => r.id === rdvId);
      if (!rdv) return;
      const updated = await apiFetch<RendezVousType>(`/api/dynamic/rendezvous/${rdvId}`, {
        method: "PUT",
        body: { ...rdv, statut },
      });
      setRendezVousData((prev) => prev.map((r) => (r.id === rdvId ? updated : r)));
      toast.success(title, { description: `Statut du RDV ${rdvId} mis à jour.` });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de mettre à jour le statut.";
      toast.error(msg);
    }
  };

  const handleDeleteRdv = async (rdvId: string) => {
    try {
      await apiFetch(`/api/dynamic/rendezvous/${rdvId}`, { method: "DELETE" });
      setRendezVousData((prev) => prev.filter((r) => r.id !== rdvId));
      toast.success(`Rendez-vous ${rdvId} supprimé.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Échec de la suppression.";
      toast.error(msg);
    }
  };

  const listTitle =
    viewMode === "all"
      ? "Tous les Rendez-vous"
      : viewMode === "today"
        ? "Rendez-vous d'Aujourd'hui"
        : `Rendez-vous du ${format(selectedDate, "dd MMMM yyyy", { locale: fr })}`;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Rendez-vous</h1>
            <p className="text-slate-600 dark:text-slate-400">Planning et programmation des consultations</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={handleNewRdv}>
          <Plus className="w-4 h-4 mr-2" />
          Nouveau RDV
        </Button>
      </div>

      {/* Search & Filter */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par patient, motif ou médecin..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant={viewMode === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("all")}
              >
                Tous ({rendezVousData.length})
              </Button>
              <Button
                variant={viewMode === "today" ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setSelectedDate(new Date());
                  setViewMode("today");
                }}
              >
                Aujourd'hui ({todayRdvCount})
              </Button>
              <Button
                variant={viewMode === "selected" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("selected")}
              >
                Par date
              </Button>

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm">
                    <Filter className="w-4 h-4 mr-2" />
                    Filtres
                    {(statutFilter !== ALL_VALUE || typeFilter !== ALL_VALUE) && (
                      <Badge className="ml-2 bg-medical-600 text-white">Actifs</Badge>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-72 space-y-4" align="end">
                  <div className="space-y-2">
                    <Label>Statut</Label>
                    <Select value={statutFilter} onValueChange={setStatutFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_VALUE}>Tous</SelectItem>
                        <SelectItem value="Programmé">Programmé</SelectItem>
                        <SelectItem value="Confirmé">Confirmé</SelectItem>
                        <SelectItem value="En attente">En attente</SelectItem>
                        <SelectItem value="Annulé">Annulé</SelectItem>
                        <SelectItem value="Terminé">Terminé</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ALL_VALUE}>Tous</SelectItem>
                        <SelectItem value="Consultation générale">Consultation générale</SelectItem>
                        <SelectItem value="Bilan de santé">Bilan de santé</SelectItem>
                        <SelectItem value="Consultation urgente">Consultation urgente</SelectItem>
                        <SelectItem value="Suivi spécialisé">Suivi spécialisé</SelectItem>
                        <SelectItem value="Consultation préventive">Consultation préventive</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      setStatutFilter(ALL_VALUE);
                      setTypeFilter(ALL_VALUE);
                    }}
                  >
                    Réinitialiser
                  </Button>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Calendar */}
        <Card className="border-0 medical-shadow">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <CalendarIcon className="w-5 h-5 text-medical-600" />
              <span>Calendrier</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(date) => {
                if (date) {
                  setSelectedDate(date);
                  setViewMode("selected");
                }
              }}
              modifiers={{ booked: appointmentDates }}
              modifiersClassNames={{ booked: "font-bold underline decoration-medical-500" }}
              className="rounded-md border-0"
            />
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Aujourd'hui</span>
                <Badge variant="outline">{todayRdvCount} RDV</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-400">Total planifiés</span>
                <Badge variant="outline">{rendezVousData.length} RDV</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Rendez-vous List */}
        <div className="lg:col-span-3 space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-medical-600" />
                  <span>{listTitle}</span>
                </div>
                <Badge variant="outline">{filteredRdv.length} consultation{filteredRdv.length > 1 ? "s" : ""}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {isLoading ? (
                <div className="py-12 text-center text-muted-foreground">Chargement des rendez-vous...</div>
              ) : filteredRdv.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <CalendarIcon className="w-10 h-10 mx-auto mb-3 opacity-40" />
                  <p>Aucun rendez-vous pour cette sélection.</p>
                </div>
              ) : (
                filteredRdv.map((rdv) => (
                  <div
                    key={rdv.id}
                    className={`p-4 border-l-4 ${getTypeColor(rdv.type)} bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-slate-100 dark:border-slate-800`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex flex-wrap items-center gap-3">
                          <div className="flex items-center space-x-2">
                            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {rdv.date} · {rdv.heure}
                            </span>
                            <span className="text-sm text-slate-500 dark:text-slate-400">({rdv.duree})</span>
                          </div>
                          <Badge className={getStatutBadge(rdv.statut)}>
                            {getStatutIcon(rdv.statut)}
                            <span className="ml-1">{rdv.statut}</span>
                          </Badge>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" aria-label={`Actions pour RDV ${rdv.id}`}>
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                            <DropdownMenuItem onClick={() => handleEditRdv(rdv)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => updateRdvStatus(rdv.id, "Confirmé", "Rendez-vous confirmé")}>
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Confirmer
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => updateRdvStatus(rdv.id, "Terminé", "Rendez-vous terminé")}>
                              <CheckCircle className="w-4 h-4 mr-2" />
                              Marquer terminé
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => updateRdvStatus(rdv.id, "Annulé", "Rendez-vous annulé")}>
                              <XCircle className="w-4 h-4 mr-2" />
                              Annuler
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteRdv(rdv.id)} className="text-red-600">
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center space-x-2">
                            <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <div>
                              <div className="font-medium text-slate-800 dark:text-slate-100">{rdv.patient}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400">
                                {rdv.patientId ? `ID: ${rdv.patientId}` : "Patient externe"}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <MapPin className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                            <div>
                              <div className="text-sm font-medium text-slate-700 dark:text-slate-200">{rdv.medecin}</div>
                              {rdv.cabinet && <div className="text-xs text-slate-500 dark:text-slate-400">{rdv.cabinet}</div>}
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2">
                          {rdv.telephone && (
                            <div className="flex items-center space-x-2">
                              <Phone className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                              <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.telephone}</span>
                            </div>
                          )}
                          {rdv.email && (
                            <div className="flex items-center space-x-2">
                              <Mail className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                              <span className="text-sm text-slate-600 dark:text-slate-400">{rdv.email}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1 text-sm">
                        <div>
                          <span className="font-medium text-slate-700 dark:text-slate-200">Type : </span>
                          <span className="text-slate-600 dark:text-slate-400">{rdv.type}</span>
                        </div>
                        <div>
                          <span className="font-medium text-slate-700 dark:text-slate-200">Motif : </span>
                          <span className="text-slate-600 dark:text-slate-400">{rdv.motif}</span>
                        </div>
                        {rdv.notes && (
                          <div>
                            <span className="font-medium text-slate-700 dark:text-slate-200">Notes : </span>
                            <span className="text-slate-600 dark:text-slate-400">{rdv.notes}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateRdvStatus(rdv.id, "Confirmé", "Rendez-vous confirmé")}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Confirmer
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => handleEditRdv(rdv)}>
                          <Edit className="w-4 h-4 mr-1" />
                          Modifier
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateRdvStatus(rdv.id, "Annulé", "Rendez-vous annulé")}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Annuler
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-success-600">
                {rendezVousData.filter((rdv) => rdv.statut === "Confirmé").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Confirmés</div>
            </Card>
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-yellow-600">
                {rendezVousData.filter((rdv) => rdv.statut === "En attente").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">En attente</div>
            </Card>
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-medical-600">
                {rendezVousData.filter((rdv) => rdv.statut === "Programmé").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Programmés</div>
            </Card>
            <Card className="border-0 medical-shadow text-center p-4">
              <div className="text-2xl font-bold text-red-600">
                {rendezVousData.filter((rdv) => rdv.statut === "Annulé").length}
              </div>
              <div className="text-sm text-slate-600 dark:text-slate-400">Annulés</div>
            </Card>
          </div>
        </div>
      </div>

      <RendezVousForm
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setPrefillPatient(null);
        }}
        onSubmit={handleSubmitRdv}
        editingRdv={editingRdv}
        patients={patients}
        initialPatient={prefillPatient}
        initialDate={selectedDate}
        defaultMedecin={defaultMedecin}
      />
    </div>
  );
};

export default RendezVous;
