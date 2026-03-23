import { SidebarTrigger } from "@/components/ui/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  TrendingUp, 
  Users, 
  Activity, 
  Calendar,
  BarChart3,
  PieChart,
  Download,
  Filter
} from "lucide-react";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart as RechartsPieChart, Cell, LineChart, Line, Area, AreaChart, Pie } from 'recharts';

const Statistiques = () => {
  // Données de consultation par mois
  const consultationsData = [
    { mois: 'Jan', consultations: 890, examens: 234, ordonnances: 456 },
    { mois: 'Feb', consultations: 1200, examens: 289, ordonnances: 523 },
    { mois: 'Mar', consultations: 1100, examens: 312, ordonnances: 498 },
    { mois: 'Apr', consultations: 1350, examens: 378, ordonnances: 612 },
    { mois: 'May', consultations: 1256, examens: 342, ordonnances: 587 },
    { mois: 'Jun', consultations: 1456, examens: 398, ordonnances: 634 }
  ];

  // Répartition par type de patient
  const patientTypeData = [
    { name: 'Étudiants', value: 1847, color: '#3b82f6' },
    { name: 'Enseignants', value: 623, color: '#10b981' },
    { name: 'ATS', value: 377, color: '#8b5cf6' }
  ];

  // Types de maladies les plus fréquentes
  const maladiesData = [
    { maladie: 'Fatigue/Stress', cas: 234, pourcentage: 18.2 },
    { maladie: 'Infections respiratoires', cas: 189, pourcentage: 14.7 },
    { maladie: 'Troubles digestifs', cas: 167, pourcentage: 13.0 },
    { maladie: 'Hypertension', cas: 145, pourcentage: 11.3 },
    { maladie: 'Allergies', cas: 123, pourcentage: 9.6 },
    { maladie: 'Diabète', cas: 98, pourcentage: 7.6 },
    { maladie: 'Autres', cas: 328, pourcentage: 25.6 }
  ];

  // Données de satisfaction
  const satisfactionData = [
    { periode: 'Q1 2024', satisfaction: 87, ponctualite: 92, qualite: 89 },
    { periode: 'Q2 2024', satisfaction: 89, ponctualite: 94, qualite: 91 },
    { periode: 'Q3 2024', satisfaction: 91, ponctualite: 96, qualite: 93 },
    { periode: 'Q4 2024', satisfaction: 89, ponctualite: 94, qualite: 92 }
  ];

  const handleExportStats = () => {
    toast.success("Exportation démarrée", { description: "Le fichier CSV sera téléchargé sous peu." });
    setTimeout(() => {
      const csvContent = "data:text/csv;charset=utf-8," + 
        "Mois,Consultations,Examens,Ordonnances\n" +
        consultationsData.map(c => `${c.mois},${c.consultations},${c.examens},${c.ordonnances}`).join("\n");
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement("a");
      link.setAttribute("href", encodedUri);
      link.setAttribute("download", "sina_diag_stats_2024.csv");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }, 1000);
  };

  const handleFilter = () => {
    toast.info("Filtres avancés", { description: "Le panneau de filtres des statistiques sera bientôt disponible dans la v2." });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Statistiques Médicales</h1>
            <p className="text-slate-600 dark:text-slate-400">Consultations, maladies et analyses de performance</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={handleFilter}>
            <Filter className="w-4 h-4 mr-2" />
            Filtres
          </Button>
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
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Total Consultations</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">7,251</p>
                <p className="text-sm text-success-600">+12.5% ce mois</p>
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
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">2,847</p>
                <p className="text-sm text-success-600">+8.2% ce mois</p>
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
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Taux Satisfaction</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">91%</p>
                <p className="text-sm text-success-600">+2.1% ce mois</p>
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
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">RDV Programmés</p>
                <p className="text-3xl font-bold text-slate-800 dark:text-slate-100">324</p>
                <p className="text-sm text-medical-600">Cette semaine</p>
              </div>
              <div className="w-12 h-12 bg-gradient-to-br from-orange-500 to-orange-600 rounded-lg flex items-center justify-center">
                <Calendar className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs pour différentes vues */}
      <Tabs defaultValue="consultations" className="space-y-6">
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="consultations" className="data-[state=active]:bg-medical-100">
            Consultations
          </TabsTrigger>
          <TabsTrigger value="patients" className="data-[state=active]:bg-medical-100">
            Patients
          </TabsTrigger>
          <TabsTrigger value="maladies" className="data-[state=active]:bg-medical-100">
            Maladies
          </TabsTrigger>
          <TabsTrigger value="performance" className="data-[state=active]:bg-medical-100">
            Performance
          </TabsTrigger>
        </TabsList>

        {/* Consultations Tab */}
        <TabsContent value="consultations" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <BarChart3 className="w-5 h-5 text-medical-600" />
                  <span>Évolution des Consultations</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={consultationsData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="mois" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="consultations" fill="#0ea5e9" />
                    <Bar dataKey="examens" fill="#10b981" />
                    <Bar dataKey="ordonnances" fill="#8b5cf6" />
                  </BarChart>
                </ResponsiveContainer>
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
                <div className="flex justify-center space-x-4 mt-4">
                  {patientTypeData.map((item) => (
                    <div key={item.name} className="flex items-center space-x-2">
                      <div 
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm text-slate-600 dark:text-slate-400">{item.name}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Patients Tab */}
        <TabsContent value="patients" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle>Répartition Détaillée des Patients</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {patientTypeData.map((type) => (
                  <div key={type.name} className="text-center p-6 rounded-lg bg-gradient-to-br from-slate-50 to-slate-100">
                    <div className="text-3xl font-bold mb-2" style={{ color: type.color }}>
                      {type.value}
                    </div>
                    <div className="text-lg font-medium text-slate-800 dark:text-slate-100 mb-1">{type.name}</div>
                    <div className="text-sm text-slate-600 dark:text-slate-400">
                      {((type.value / patientTypeData.reduce((sum, item) => sum + item.value, 0)) * 100).toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Maladies Tab */}
        <TabsContent value="maladies" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle>Maladies les Plus Fréquentes</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {maladiesData.map((maladie, index) => (
                  <div key={index} className="flex items-center justify-between p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50">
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
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardHeader>
              <CardTitle>Indicateurs de Performance</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={satisfactionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="periode" />
                  <YAxis domain={[80, 100]} />
                  <Tooltip />
                  <Area type="monotone" dataKey="satisfaction" stackId="1" stroke="#0ea5e9" fill="#0ea5e9" fillOpacity={0.6} />
                  <Area type="monotone" dataKey="ponctualite" stackId="2" stroke="#10b981" fill="#10b981" fillOpacity={0.6} />
                  <Area type="monotone" dataKey="qualite" stackId="3" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.6} />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex justify-center space-x-6 mt-4">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full bg-medical-500" />
                  <span className="text-sm text-slate-600 dark:text-slate-400">Satisfaction</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full bg-success-500" />
                  <span className="text-sm text-slate-600 dark:text-slate-400">Ponctualité</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full bg-purple-500" />
                  <span className="text-sm text-slate-600 dark:text-slate-400">Qualité</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Statistiques;
