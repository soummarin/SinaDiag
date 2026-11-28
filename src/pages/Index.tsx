import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  Calendar,
  FileText,
  Stethoscope,
  Users,
  Activity,
  TrendingUp,
  Clock,
  AlertCircle,
  UserPlus,
  RefreshCw,
} from "lucide-react";
import { StatsCard } from "@/components/StatsCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Link } from "react-router-dom";
import { apiFetch, ApiError } from "@/lib/api";
import type { StatsResponse } from "@/types/medical";

const Index = () => {
  const { user } = useAuth();
  const [statsData, setStatsData] = useState<StatsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    if (!user) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiFetch<StatsResponse>(`/api/stats?doctor_id=${encodeURIComponent(user.id)}`);
      setStatsData(data);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de charger les statistiques.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Tableau de Bord</h1>
            <p className="text-slate-600 dark:text-slate-400">Vue d'ensemble du système médical</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {error && (
            <Button variant="outline" size="sm" onClick={loadStats}>
              <RefreshCw className="w-4 h-4 mr-1" />
              Réessayer
            </Button>
          )}
          <Badge
            variant="outline"
            className={
              error
                ? "text-red-600 border-red-200 dark:border-red-800"
                : "text-success-600 border-success-200 dark:border-green-800"
            }
          >
            <Activity className="w-3 h-3 mr-1" />
            {error ? "Connexion dégradée" : "Système Actif"}
          </Badge>
        </div>
      </div>

      {error && (
        <Card className="border border-red-200 dark:border-red-800 bg-red-50/60 dark:bg-red-900/20">
          <CardContent className="p-4 flex items-center justify-between">
            <span className="text-sm text-red-700 dark:text-red-300">{error}</span>
            <Button variant="outline" size="sm" onClick={loadStats}>
              Actualiser
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Patients Totaux"
          value={isLoading ? "…" : String(statsData?.totals.patients ?? 0)}
          subtitle="Enseignants, Étudiants, ATS"
          icon={Users}
          color="blue"
        />
        <StatsCard
          title="Consultations IA"
          value={isLoading ? "…" : String(statsData?.totals.consultations ?? 0)}
          subtitle="Enregistrées en base"
          icon={Stethoscope}
          color="green"
        />
        <StatsCard
          title="Total Rendez-vous"
          value={isLoading ? "…" : String(statsData?.totals.rendezvous ?? 0)}
          subtitle="Dans le système"
          icon={Calendar}
          color="purple"
        />
        <StatsCard
          title="Ordonnances"
          value={isLoading ? "…" : String(statsData?.totals.ordonnances ?? 0)}
          subtitle="Prescrites"
          icon={FileText}
          color="orange"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activity */}
        <Card className="lg:col-span-2 border-0 medical-shadow">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Activity className="w-5 h-5 text-medical-600" />
              <span>Activité Récente</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {isLoading ? (
              <div className="text-center py-8 text-slate-500 dark:text-slate-400">Chargement de l'activité...</div>
            ) : statsData?.recent_activity && statsData.recent_activity.length > 0 ? (
              statsData.recent_activity.map((activity, index) => (
                <div
                  key={`${activity.action}-${activity.date}-${index}`}
                  className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <p className="font-medium text-slate-800 dark:text-slate-100">{activity.action}</p>
                      <Badge variant="outline" className="text-xs">
                        {activity.type}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{activity.patient}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {activity.date} {activity.time}
                    </p>
                  </div>
                  <Badge
                    className={
                      activity.status === "Complété" || activity.status === "Terminé"
                        ? "bg-success-100 text-success-700 dark:bg-green-900/40 dark:text-green-300"
                        : activity.status === "En attente"
                          ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300"
                          : activity.status === "Urgente"
                            ? "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                            : "bg-medical-100 text-medical-700 dark:bg-sky-900/40 dark:text-sky-300"
                    }
                  >
                    {activity.status}
                  </Badge>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-slate-500 dark:text-slate-400">
                <Activity className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">Aucune activité récente</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions & Alerts */}
        <div className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-medical-600" />
                <span>Actions Rapides</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button asChild className="w-full medical-gradient hover:opacity-90" size="lg">
                <Link to="/patients">
                  <UserPlus className="w-4 h-4 mr-2" />
                  Nouveau Patient
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full" size="lg">
                <Link to="/rendez-vous">
                  <Calendar className="w-4 h-4 mr-2" />
                  Programmer RDV
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full" size="lg">
                <Link to="/ordonnances">
                  <FileText className="w-4 h-4 mr-2" />
                  Créer Ordonnance
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full" size="lg">
                <Link to="/consultation">
                  <Stethoscope className="w-4 h-4 mr-2" />
                  Nouvelle Consultation IA
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full" size="lg">
                <Link to="/assistant">
                  <Activity className="w-4 h-4 mr-2" />
                  Assistant NLP / RAG IA
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-0 border-l-4 border-l-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 dark:border-l-yellow-500">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2 text-yellow-800 dark:text-yellow-300">
                <AlertCircle className="w-5 h-5" />
                <span>Alertes</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {statsData?.alerts && statsData.alerts.length > 0 ? (
                statsData.alerts.map((alert, index) => (
                  <div key={index} className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                      <span className="text-sm font-medium text-yellow-800 dark:text-yellow-300">{alert.title}</span>
                    </div>
                    <p className="text-xs text-yellow-700 dark:text-yellow-400 ml-6">{alert.desc}</p>
                  </div>
                ))
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <Clock className="w-4 h-4 text-yellow-600 dark:text-yellow-400" />
                    <span className="text-sm font-medium text-yellow-800 dark:text-yellow-300">Aucune alerte</span>
                  </div>
                  <p className="text-xs text-yellow-700 dark:text-yellow-400 ml-6">Tout est à jour</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Real Computed Indicators */}
      <Card className="border-0 medical-shadow">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="w-5 h-5 text-medical-600" />
            <span>Indicateurs Cliniques Calculés</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 rounded-lg bg-medical-50 dark:bg-medical-900/20">
              <div className="text-2xl font-bold text-medical-700 dark:text-medical-300">
                {statsData?.overview.avg_confidence ?? 0}%
              </div>
              <div className="text-sm text-medical-600 dark:text-medical-400">Confiance IA moyenne</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-success-50 dark:bg-success-900/20">
              <div className="text-2xl font-bold text-success-700 dark:text-success-300">
                {statsData?.overview.ponctualite ?? 100}%
              </div>
              <div className="text-sm text-success-600 dark:text-success-400">RDV confirmés / terminés</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-purple-50 dark:bg-purple-900/20">
              <div className="text-2xl font-bold text-purple-700 dark:text-purple-300">
                {statsData?.overview.suivi ?? 0}%
              </div>
              <div className="text-sm text-purple-600 dark:text-purple-400">Patients avec suivi actif</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Index;
