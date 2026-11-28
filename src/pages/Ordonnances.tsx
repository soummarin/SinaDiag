import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Search,
  Plus,
  Filter,
  MoreVertical,
  Eye,
  Download,
  Pill,
  User,
  Calendar,
  FileText,
  Printer,
  Send,
  Edit,
  Trash2,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import OrdonnanceForm, { type OrdonnanceFormPayload } from "@/components/OrdonnanceForm";
import OrdonnanceDetailsModal from "@/components/OrdonnanceDetailsModal";
import { toast } from "sonner";
import { apiFetch, ApiError, printStructuredReport } from "@/lib/api";
import type { Ordonnance, Patient } from "@/types/medical";

const ALL_VALUE = "__all__";

const Ordonnances = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("toutes");
  const [medecinFilter, setMedecinFilter] = useState(ALL_VALUE);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [selectedOrdonnance, setSelectedOrdonnance] = useState<Ordonnance | null>(null);
  const [editingOrdonnance, setEditingOrdonnance] = useState<Ordonnance | null>(null);

  const [sendTarget, setSendTarget] = useState<Ordonnance | null>(null);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [isSending, setIsSending] = useState(false);

  const { user } = useAuth();
  const [ordonnancesData, setOrdonnancesData] = useState<Ordonnance[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const defaultMedecin = user
    ? `Dr. ${user.firstName && user.lastName ? `${user.firstName} ${user.lastName}` : user.full_name || ""}`.trim()
    : "";

  const fetchOrdonnances = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const [ords, pts] = await Promise.all([
        apiFetch<Ordonnance[]>(`/api/dynamic/ordonnances?doctor_id=${encodeURIComponent(user.id)}`),
        apiFetch<Patient[]>(`/api/patients?doctor_id=${encodeURIComponent(user.id)}`).catch(() => []),
      ]);
      setOrdonnancesData(ords);
      setPatients(pts);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de charger les ordonnances.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchOrdonnances();
  }, [fetchOrdonnances]);

  const uniqueMedecins = Array.from(new Set(ordonnancesData.map((o) => o.medecin).filter(Boolean)));

  const filteredOrdonnances = ordonnancesData.filter((ordonnance) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      !q ||
      (ordonnance.patient || "").toLowerCase().includes(q) ||
      (ordonnance.diagnostic || "").toLowerCase().includes(q) ||
      (ordonnance.medicaments || []).some((med) => (med.nom || "").toLowerCase().includes(q));
    const matchesTab =
      activeTab === "toutes" ||
      (activeTab === "actives" && ordonnance.statut === "Active") ||
      (activeTab === "terminees" && ordonnance.statut === "Terminée") ||
      (activeTab === "urgentes" && ordonnance.statut === "Urgente");
    const matchesMedecin = medecinFilter === ALL_VALUE || ordonnance.medecin === medecinFilter;
    return matchesSearch && matchesTab && matchesMedecin;
  });

  const getStatutBadge = (statut: string) => {
    const colors: Record<string, string> = {
      Active: "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300",
      Terminée: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200",
      Urgente: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
      "En attente": "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
    };
    return colors[statut] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  };

  const handleNewOrdonnance = () => {
    setEditingOrdonnance(null);
    setIsFormOpen(true);
  };

  const handleEditOrdonnance = (ordonnance: Ordonnance) => {
    setEditingOrdonnance(ordonnance);
    setIsDetailsOpen(false);
    setIsFormOpen(true);
  };

  const handleViewDetails = (ordonnance: Ordonnance) => {
    setSelectedOrdonnance(ordonnance);
    setIsDetailsOpen(true);
  };

  const handleDeleteOrdonnance = async (ordonnanceId: string) => {
    try {
      await apiFetch(`/api/dynamic/ordonnances/${ordonnanceId}`, { method: "DELETE" });
      setOrdonnancesData((prev) => prev.filter((o) => o.id !== ordonnanceId));
      setIsDetailsOpen(false);
      toast.success(`Ordonnance ${ordonnanceId} supprimée.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Échec de la suppression.";
      toast.error(msg);
    }
  };

  const handleSubmitOrdonnance = async (ordonnanceData: OrdonnanceFormPayload) => {
    try {
      const data = editingOrdonnance
        ? await apiFetch<Ordonnance>(`/api/dynamic/ordonnances/${editingOrdonnance.id}`, {
            method: "PUT",
            body: ordonnanceData,
          })
        : await apiFetch<Ordonnance>("/api/dynamic/ordonnances", {
            method: "POST",
            body: ordonnanceData,
          });

      if (editingOrdonnance) {
        setOrdonnancesData((prev) => prev.map((o) => (o.id === data.id ? data : o)));
      } else {
        setOrdonnancesData((prev) => [data, ...prev]);
      }
      setIsFormOpen(false);
      toast.success(editingOrdonnance ? `Ordonnance ${data.id} modifiée.` : `Ordonnance ${data.id} créée.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible d'enregistrer l'ordonnance.";
      toast.error(msg);
    }
  };

  const handleRenewOrdonnance = async (ordonnance: Ordonnance) => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const created = await apiFetch<Ordonnance>("/api/dynamic/ordonnances", {
        method: "POST",
        body: {
          patient: ordonnance.patient,
          patientId: ordonnance.patientId || "",
          medecin: ordonnance.medecin,
          date: today,
          duree: ordonnance.duree,
          statut: "Active",
          diagnostic: ordonnance.diagnostic,
          instructions: ordonnance.instructions,
          medicaments: ordonnance.medicaments,
        },
      });
      setOrdonnancesData((prev) => [created, ...prev]);
      toast.success(`Ordonnance renouvelée (${created.id}).`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de renouveler l'ordonnance.";
      toast.error(msg);
    }
  };

  const handlePrintOrdonnance = (ordonnance: Ordonnance) => {
    const ok = printStructuredReport(
      `Ordonnance Médicale — ${ordonnance.id}`,
      `Date : ${ordonnance.date} · Statut : ${ordonnance.statut}`,
      [
        {
          heading: "Patient & Prescripteur",
          rows: [
            { label: "Patient", value: `${ordonnance.patient}${ordonnance.patientId ? ` (${ordonnance.patientId})` : ""}` },
            { label: "Médecin prescripteur", value: ordonnance.medecin },
            { label: "Durée globale", value: ordonnance.duree || "Non précisée" },
            { label: "Diagnostic", value: ordonnance.diagnostic },
          ],
        },
        {
          heading: "Médicaments Prescrits",
          rows: [],
          items: ordonnance.medicaments.map(
            (m) => `${m.nom} — ${m.posologie || "Posologie usuelle"}${m.duree ? ` (${m.duree})` : ""}`
          ),
        },
        {
          heading: "Instructions Spéciales",
          rows: [{ label: "Recommandations", value: ordonnance.instructions || "Aucune" }],
        },
      ]
    );
    if (!ok) {
      toast.error("Autorisez les fenêtres contextuelles pour imprimer / exporter en PDF.");
    }
  };

  const openSendDialog = (ordonnance: Ordonnance) => {
    const matchedPatient = patients.find((p) => p.id === ordonnance.patientId);
    setRecipientEmail(matchedPatient?.email || "");
    setSendTarget(ordonnance);
  };

  const handleConfirmSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendTarget) return;
    setIsSending(true);
    try {
      const res = await apiFetch<{ message: string }>(`/api/ordonnances/${sendTarget.id}/send`, {
        method: "POST",
        body: { recipient_email: recipientEmail.trim() || null },
      });
      toast.success(res.message);
      setSendTarget(null);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible d'envoyer l'ordonnance.";
      toast.error(msg);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Ordonnances</h1>
            <p className="text-slate-600 dark:text-slate-400">Nomenclature des médicaments et prescriptions</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={handleNewOrdonnance}>
          <Plus className="w-4 h-4 mr-2" />
          Nouvelle Ordonnance
        </Button>
      </div>

      {/* Search and Filters */}
      <Card className="border-0 medical-shadow">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                placeholder="Rechercher par patient, diagnostic ou médicament..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9"
              />
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="md:w-auto">
                  <Filter className="w-4 h-4 mr-2" />
                  Filtres
                  {medecinFilter !== ALL_VALUE && <Badge className="ml-2 bg-medical-600 text-white">1</Badge>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-72 space-y-4" align="end">
                <div className="space-y-2">
                  <Label>Médecin prescripteur</Label>
                  <Select value={medecinFilter} onValueChange={setMedecinFilter}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_VALUE}>Tous les médecins</SelectItem>
                      {uniqueMedecins.map((m) => (
                        <SelectItem key={m} value={m}>
                          {m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="ghost" size="sm" className="w-full" onClick={() => setMedecinFilter(ALL_VALUE)}>
                  Réinitialiser
                </Button>
              </PopoverContent>
            </Popover>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="toutes" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Toutes ({ordonnancesData.length})
          </TabsTrigger>
          <TabsTrigger value="actives" className="data-[state=active]:bg-success-100 data-[state=active]:text-slate-900">
            Actives ({ordonnancesData.filter((o) => o.statut === "Active").length})
          </TabsTrigger>
          <TabsTrigger value="urgentes" className="data-[state=active]:bg-red-100 data-[state=active]:text-slate-900">
            Urgentes ({ordonnancesData.filter((o) => o.statut === "Urgente").length})
          </TabsTrigger>
          <TabsTrigger
            value="terminees"
            className="data-[state=active]:bg-slate-100 dark:bg-slate-800 data-[state=active]:text-slate-900 dark:data-[state=active]:text-slate-200"
          >
            Terminées ({ordonnancesData.filter((o) => o.statut === "Terminée").length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Chargement des ordonnances...</div>
          ) : (
            <div className="grid gap-4">
              {filteredOrdonnances.map((ordonnance) => (
                <Card key={ordonnance.id} className="border-0 medical-shadow hover-lift">
                  <CardContent className="p-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white">
                            <Pill className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-800 dark:text-slate-100">Ordonnance {ordonnance.id}</h3>
                            <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400">
                              <span>{ordonnance.date}</span>
                              {ordonnance.duree && (
                                <>
                                  <span>•</span>
                                  <span>Durée: {ordonnance.duree}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <Badge className={getStatutBadge(ordonnance.statut)}>{ordonnance.statut}</Badge>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{ordonnance.patient}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {ordonnance.patientId ? `ID: ${ordonnance.patientId}` : "Patient externe"}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                          <div>
                            <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{ordonnance.medecin}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">Médecin prescripteur</div>
                          </div>
                        </div>
                      </div>

                      <div className="p-3 bg-medical-50 dark:bg-sky-900/20 rounded-lg">
                        <div className="text-sm font-medium text-medical-700 dark:text-sky-300 mb-1">Diagnostic</div>
                        <div className="text-sm text-slate-700 dark:text-slate-200">{ordonnance.diagnostic}</div>
                      </div>

                      <div className="space-y-2">
                        <div className="text-sm font-medium text-slate-700 dark:text-slate-200">Médicaments prescrits:</div>
                        <div className="space-y-2">
                          {ordonnance.medicaments.map((med, index) => (
                            <div
                              key={index}
                              className="flex items-center justify-between p-3 border border-slate-200 dark:border-slate-700 rounded-lg"
                            >
                              <div className="space-y-1">
                                <div className="font-medium text-slate-800 dark:text-slate-100">{med.nom}</div>
                                <div className="text-sm text-slate-600 dark:text-slate-400">{med.posologie}</div>
                              </div>
                              {med.duree && (
                                <Badge variant="outline" className="text-xs">
                                  {med.duree}
                                </Badge>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      {ordonnance.instructions && (
                        <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border-l-4 border-yellow-400">
                          <div className="text-sm font-medium text-yellow-800 dark:text-yellow-300 mb-1">
                            Instructions spéciales
                          </div>
                          <div className="text-sm text-yellow-700 dark:text-yellow-200">{ordonnance.instructions}</div>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-700">
                        <div className="flex flex-wrap items-center gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleViewDetails(ordonnance)}>
                            <Eye className="w-4 h-4 mr-1" />
                            Voir détails
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleEditOrdonnance(ordonnance)}>
                            <Edit className="w-4 h-4 mr-1" />
                            Modifier
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handlePrintOrdonnance(ordonnance)}>
                            <Printer className="w-4 h-4 mr-1" />
                            Imprimer / PDF
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => openSendDialog(ordonnance)}>
                            <Send className="w-4 h-4 mr-1" />
                            Envoyer
                          </Button>
                        </div>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm" aria-label={`Actions pour l'ordonnance ${ordonnance.id}`}>
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-white dark:bg-slate-900 border shadow-lg z-50">
                            <DropdownMenuItem onClick={() => handleEditOrdonnance(ordonnance)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handlePrintOrdonnance(ordonnance)}>
                              <Printer className="w-4 h-4 mr-2" />
                              Imprimer
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openSendDialog(ordonnance)}>
                              <Send className="w-4 h-4 mr-2" />
                              Envoyer patient
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleRenewOrdonnance(ordonnance)}>
                              <Calendar className="w-4 h-4 mr-2" />
                              Renouveler
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handlePrintOrdonnance(ordonnance)}>
                              <Download className="w-4 h-4 mr-2" />
                              Exporter PDF
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleDeleteOrdonnance(ordonnance.id)} className="text-red-600">
                              <Trash2 className="w-4 h-4 mr-2" />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {filteredOrdonnances.length === 0 && !isLoading && (
        <Card className="border-0 medical-shadow">
          <CardContent className="p-12 text-center">
            <Pill className="w-12 h-12 text-slate-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-800 dark:text-slate-100 mb-2">Aucune ordonnance trouvée</h3>
            <p className="text-slate-600 dark:text-slate-400">
              Aucune ordonnance ne correspond à vos critères de recherche.
            </p>
          </CardContent>
        </Card>
      )}

      <OrdonnanceForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitOrdonnance}
        editingOrdonnance={editingOrdonnance}
        patients={patients}
        defaultMedecin={defaultMedecin}
      />

      <OrdonnanceDetailsModal
        ordonnance={selectedOrdonnance}
        isOpen={isDetailsOpen}
        onClose={() => setIsDetailsOpen(false)}
        onEdit={handleEditOrdonnance}
        onDelete={handleDeleteOrdonnance}
        onPrint={handlePrintOrdonnance}
        onSend={openSendDialog}
      />

      <Dialog open={!!sendTarget} onOpenChange={(open) => !open && setSendTarget(null)}>
        <DialogContent className="bg-white dark:bg-slate-900 max-w-md">
          <DialogHeader>
            <DialogTitle>Envoyer l'ordonnance {sendTarget?.id}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleConfirmSend} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="send-email">Adresse e-mail du patient</Label>
              <Input
                id="send-email"
                type="email"
                placeholder="patient@exemple.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setSendTarget(null)}>
                Annuler
              </Button>
              <Button type="submit" disabled={isSending} className="medical-gradient">
                {isSending ? "Envoi..." : "Envoyer par e-mail"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Ordonnances;
