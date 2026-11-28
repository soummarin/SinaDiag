import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrendingUp, Users, Activity, Calendar, BarChart3, PieChart, Download, Filter } from "lucide-react";
import { toast } from "sonner";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart as RechartsPieChart,
  Cell,
  Area,
  AreaChart,
  Pie,
} from "recharts";
import { apiFetch, ApiError, downloadCsv } from "@/lib/api";
import type { StatsResponse } from "@/types/medical";

const ALL_VALUE = "__all__";

const Statistiques = () => {
  const { user } = useAuth();
  const [statsData, setStatsData] = useState<StatsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [periodFilter, setPeriodFilter] = useState(ALL_VALUE);

  const loadStats = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const data = await apiFetch<StatsResponse>(`/api/stats?doctor_id=${encodeURIComponent(user.id)}`);
      setStatsData(data);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de charger les statistiques.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const rawConsultationsData = statsData?.monthly_chart || [];
  const consultationsData =
    periodFilter === ALL_VALUE
      ? rawConsultationsData
      : rawConsultationsData.filter((c) => c.mois === periodFilter);

  const patientTypeData = statsData?.patient_types || [];
  const maladiesData = statsData?.top_diseases || [];
  const totalTypeCount = patientTypeData.reduce((sum, item) => sum + item.value, 0) || 1;

  const handleExportStats = () => {
    downloadCsv(
      "sina_diag_statistiques.csv",
      ["Mois", "Consultations IA", "Examens", "Ordonnances", "Rendez-vous"],
      consultationsData.map((c) => [
        c.mois,
        c.consultations,
        c.examens,
        c.ordonnances,
        c.rendezvous ?? 0,
      ])
    );
    toast.success("Statistiques exportées en CSV !");
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Statistiques Médicales</h1>
            <p className="text-slate-600 dark:text-slate-400">Consultations, maladies et analyses de performance réelles</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline">
                <Filter className="w-4 h-4 mr-2" />
                Filtres
                {periodFilter !== ALL_VALUE && <Badge className="ml-2 bg-medical-600 text-white">1</Badge>}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 space-y-3" align="end">
              <div className="space-y-2">
                <Label>Période mensuelle</Label>
                <Select value={periodFilter} onValueChange={setPeriodFilter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL_VALUE}>Toutes les périodes</SelectItem>
                    {rawConsultationsData.map((c) => (
                      <SelectItem key={c.mois} value={c.mois}>
                        {c.mois}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="ghost" size="sm" className="w-full" onClick={() => setPeriodFilter(ALL_VALUE)}>
                Réinitialiser
              </Button>
            </PopoverContent>
          </Popover>

          <Button variant="outline" onClick={handleExportStats}>
            <Download className="w-4 h-4 mr-2" />
            Exporter
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-0 medical-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Consultations IA</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">
                  {isLoading ? "…" : statsData?.totals.consultations ?? 0}
                </p>
                <p className="text-sm text-success-600">Total enregistré</p>
              </div>
              <div className="w-12 h-12 medical-gradient rounded-lg flex items-center justify-center">
                <Activity className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 medical-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Patients Actifs</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">
                  {isLoading ? "…" : statsData?.totals.active_patients ?? 0}
                </p>
                <p className="text-sm text-success-600">Sur {statsData?.totals.patients ?? 0} dossiers</p>
              </div>
              <div className="w-12 h-12 success-gradient rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 medical-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Confiance IA Moyenne</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">
                  {isLoading ? "…" : `${statsData?.overview.avg_confidence ?? 0}%`}
                </p>
                <p className="text-sm text-success-600">Suivi dossiers : {statsData?.overview.suivi ?? 0}%</p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border-0 medical-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">RDV Total</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">
                  {isLoading ? "…" : statsData?.totals.rendezvous ?? 0}
                </p>
                <p className="text-sm text-medical-600">Maintien : {statsData?.overview.taux_maintien_rdv ?? 100}%</p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                <Calendar className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="consultations" className="space-y-6">
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="consultations" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Activité
          </TabsTrigger>
          <TabsTrigger value="patients" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Patients
          </TabsTrigger>
          <TabsTrigger value="maladies" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Maladies
          </TabsTrigger>
          <TabsTrigger value="performance" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            Tendances
          </TabsTrigger>
        </TabsList>

        <TabsContent value="consultations" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-medical-600" />
                  <span>Évolution Mensuelle</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {consultationsData.length === 0 ? (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground text-sm">
                    Aucune donnée mensuelle enregistrée pour le moment.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={consultationsData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="mois" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="consultations" name="Consultations IA" fill="#0ea5e9" />
                      <Bar dataKey="examens" name="Examens" fill="#10b981" />
                      <Bar dataKey="ordonnances" name="Ordonnances" fill="#8b5cf6" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <PieChart className="w-5 h-5 text-medical-600" />
                  <span>Répartition par Type de Patient</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {patientTypeData.length === 0 ? (
                  <div className="h-[300px] flex items-center justify-center text-muted-foreground text-sm">
                    Aucun patient enregistré.
                  </div>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height={300}>
                      <RechartsPieChart>
                        <Tooltip />
                        <Pie
                          dataKey="value"
                          data={patientTypeData}
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          innerRadius={40}
                          paddingAngle={5}
                        >
                          {patientTypeData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </RechartsPieChart>
                    </ResponsiveContainer>
                    <div className="flex flex-wrap justify-center gap-4 mt-4">
                      {patientTypeData.map((item) => (
                        <div key={item.name} className="flex items-center space-x-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }} />
                          <span className="text-sm capitalize text-slate-600 dark:text-slate-400">
                            {item.name} ({item.value})
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="patients" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle>Répartition Détaillée des Patients</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {patientTypeData.map((type) => (
                  <div
                    key={type.name}
                    className="text-center p-6 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                  >
                    <div className="text-3xl font-bold mb-2" style={{ color: type.color }}>
                      {type.value}
                    </div>
                    <div className="text-lg font-medium capitalize text-slate-800 dark:text-slate-100 mb-1">
                      {type.name}
                    </div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                      {((type.value / totalTypeCount) * 100).toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="maladies" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle>Diagnostics les Plus Fréquents</CardTitle>
            </CardHeader>
            <CardContent>
              {maladiesData.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground text-sm">
                  Aucun diagnostic enregistré pour le moment.
                </p>
              ) : (
                <div className="space-y-4">
                  {maladiesData.map((maladie, index) => (
                    <div
                      key={`${maladie.maladie}-${index}`}
                      className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50"
                    >
                      <div className="flex items-center space-x-4">
                        <div className="w-8 h-8 rounded-full bg-medical-500 text-white flex items-center justify-center text-sm font-bold">
                          {index + 1}
                        </div>
                        <div>
                          <div className="font-medium text-slate-800 dark:text-slate-100">{maladie.maladie}</div>
                          <div className="text-sm text-slate-600 dark:text-slate-400">{maladie.cas} cas</div>
                        </div>
                      </div>
                      <Badge variant="outline" className="text-medical-600">
                        {maladie.pourcentage}%
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle>Courbe d'Activité Clinique</CardTitle>
            </CardHeader>
            <CardContent>
              {consultationsData.length === 0 ? (
                <div className="h-[350px] flex items-center justify-center text-muted-foreground text-sm">
                  Pas encore suffisamment de données chronologiques.
                </div>
              ) : (
                <>
                  <ResponsiveContainer width="100%" height={360}>
                    <AreaChart data={consultationsData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="mois" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="consultations"
                        name="Consultations IA"
                        stroke="#0ea5e9"
                        fill="#0ea5e9"
                        fillOpacity={0.35}
                      />
                      <Area
                        type="monotone"
                        dataKey="examens"
                        name="Examens"
                        stroke="#10b981"
                        fill="#10b981"
                        fillOpacity={0.35}
                      />
                      <Area
                        type="monotone"
                        dataKey="ordonnances"
                        name="Ordonnances"
                        stroke="#8b5cf6"
                        fill="#8b5cf6"
                        fillOpacity={0.35}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap justify-center gap-6 mt-4">
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-medical-500" />
                      <span className="text-sm text-slate-600 dark:text-slate-400">Consultations IA</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-success-500" />
                      <span className="text-sm text-slate-600 dark:text-slate-400">Examens</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <div className="w-3 h-3 rounded-full bg-purple-500" />
                      <span className="text-sm text-slate-600 dark:text-slate-400">Ordonnances</span>
                    </div>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Statistiques;
