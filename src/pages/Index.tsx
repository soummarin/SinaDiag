
import { Calendar, FileText, Stethoscope, Users, Activity, TrendingUp, Clock, AlertCircle, UserPlus } from "lucide-react";
import { StatsCard } from "@/components/StatsCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Link } from "react-router-dom";

const Index = () => {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Tableau de Bord</h1>
            <p className="text-slate-600 dark:text-slate-400">Vue d'ensemble du système médical</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Badge variant="outline" className="text-success-600 border-success-200">
            <Activity className="w-3 h-3 mr-1" />
            Système Actif
          </Badge>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Patients Totaux"
          value="2,847"
          subtitle="Enseignants, Étudiants, ATS"
          icon={Users}
          trend={{ value: 8.2, isPositive: true }}
          color="blue"
        />
        <StatsCard
          title="Consultations/Mois"
          value="1,256"
          subtitle="Moyenne mensuelle"
          icon={Stethoscope}
          trend={{ value: 12.5, isPositive: true }}
          color="green"
        />
        <StatsCard
          title="Rendez-vous Aujourd'hui"
          value="24"
          subtitle="8 en attente"
          icon={Calendar}
          color="purple"
        />
        <StatsCard
          title="Ordonnances"
          value="342"
          subtitle="Ce mois-ci"
          icon={FileText}
          trend={{ value: 5.8, isPositive: true }}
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
            {[
              {
                time: "Il y a 5 min",
                action: "Nouvelle consultation",
                patient: "Dr. Sarah Martin - Étudiant",
                type: "Examen médical",
                status: "En cours"
              },
              {
                time: "Il y a 12 min", 
                action: "Ordonnance créée",
                patient: "Prof. Ahmed Ben Ali - Enseignant",
                type: "Prescription",
                status: "Complété"
              },
              {
                time: "Il y a 20 min",
                action: "Rendez-vous programmé",
                patient: "Mme. Fatima Zahra - ATS",
                type: "Suivi médical",
                status: "Programmé"
              },
              {
                time: "Il y a 35 min",
                action: "Résultats d'examen",
                patient: "M. Karim Hassani - Étudiant",
                type: "Analyse sanguine",
                status: "Disponible"
              }
            ].map((activity, index) => (
              <div key={index} className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:bg-slate-800 transition-colors">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <p className="font-medium text-slate-800 dark:text-slate-100">{activity.action}</p>
                    <Badge variant="outline" className="text-xs">
                      {activity.type}
                    </Badge>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{activity.patient}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activity.time}</p>
                </div>
                <Badge 
                  variant={activity.status === "Complété" ? "default" : "secondary"}
                  className={
                    activity.status === "Complété" ? "bg-success-100 text-success-700" :
                    activity.status === "En cours" ? "bg-yellow-100 text-yellow-700" :
                    "bg-medical-100 text-medical-700"
                  }
                >
                  {activity.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Quick Actions & Alerts */}
        <div className="space-y-6">
          {/* Quick Actions */}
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
            </CardContent>
          </Card>

          {/* Alerts */}
          <Card className="border-0 border-l-4 border-l-yellow-400 bg-yellow-50">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2 text-yellow-800">
                <AlertCircle className="w-5 h-5" />
                <span>Alertes</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-yellow-600" />
                  <span className="text-sm font-medium text-yellow-800">
                    3 vaccinations obligatoires
                  </span>
                </div>
                <p className="text-xs text-yellow-700 ml-6">
                  Rappels à effectuer cette semaine
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-yellow-600" />
                  <span className="text-sm font-medium text-yellow-800">
                    12 consultations annuelles
                  </span>
                </div>
                <p className="text-xs text-yellow-700 ml-6">
                  À programmer avant fin du mois
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Statistics Preview */}
      <Card className="border-0 medical-shadow">
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <TrendingUp className="w-5 h-5 text-medical-600" />
            <span>Aperçu Statistiques</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-4 rounded-lg bg-medical-50">
              <div className="text-2xl font-bold text-medical-700">89%</div>
              <div className="text-sm text-medical-600">Taux de satisfaction</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-success-50">
              <div className="text-2xl font-bold text-success-700">94%</div>
              <div className="text-sm text-success-600">Ponctualité RDV</div>
            </div>
            <div className="text-center p-4 rounded-lg bg-purple-50">
              <div className="text-2xl font-bold text-purple-700">76%</div>
              <div className="text-sm text-purple-600">Suivi des traitements</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Index;
