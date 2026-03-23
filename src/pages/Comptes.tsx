
import { useState } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { 
  Search, 
  Plus, 
  Settings, 
  User,
  Shield,
  Key,
  Mail,
  Bell,
  Database,
  Download,
  Upload,
  Trash2,
  Edit,
  UserPlus,
  Lock,
  Unlock
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const Comptes = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("utilisateurs");
  const { toast } = useToast();

  const utilisateursData = [
    {
      id: "U001",
      nom: "Dr. Hassan Alami",
      email: "hassan.alami@univ.ma",
      role: "Médecin chef",
      statut: "Actif",
      derniereConnexion: "2024-06-08 09:15",
      permissions: ["lecture", "ecriture", "suppression", "admin"],
      telephone: "0661234567",
      specialite: "Médecine générale"
    },
    {
      id: "U002", 
      nom: "Dr. Fatima Zarrouk",
      email: "fatima.zarrouk@univ.ma",
      role: "Médecin",
      statut: "Actif",
      derniereConnexion: "2024-06-08 08:30",
      permissions: ["lecture", "ecriture"],
      telephone: "0662345678",
      specialite: "Cardiologie"
    },
    {
      id: "U003",
      nom: "Amina Benjelloun", 
      email: "amina.benjelloun@univ.ma",
      role: "Secrétaire médicale",
      statut: "Actif",
      derniereConnexion: "2024-06-07 17:45",
      permissions: ["lecture", "ecriture"],
      telephone: "0663456789",
      specialite: "Administration"
    },
    {
      id: "U004",
      nom: "Karim El Fassi",
      email: "karim.elfassi@univ.ma", 
      role: "IT Support",
      statut: "Inactif",
      derniereConnexion: "2024-06-05 16:20",
      permissions: ["lecture"],
      telephone: "0664567890",
      specialite: "Informatique"
    }
  ];

  const systemSettings = {
    notifications: {
      emailNotifications: true,
      pushNotifications: true,
      smsNotifications: false,
      appointmentReminders: true,
      systemAlerts: true
    },
    security: {
      twoFactorAuth: true,
      passwordExpiration: 90,
      sessionTimeout: 30,
      loginAttempts: 3
    },
    database: {
      autoBackup: true,
      backupFrequency: "daily",
      retentionPeriod: 365,
      lastBackup: "2024-06-08 02:00"
    }
  };

  const filteredUsers = utilisateursData.filter(user =>
    user.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (statut: string) => {
    return statut === "Actif" 
      ? "bg-success-100 text-success-700"
      : "bg-red-100 text-red-700";
  };

  const getRoleBadge = (role: string) => {
    const colors = {
      "Médecin chef": "bg-purple-100 text-purple-700",
      "Médecin": "bg-medical-100 text-medical-700",
      "Secrétaire médicale": "bg-blue-100 text-blue-700",
      "IT Support": "bg-gray-100 text-gray-700"
    };
    return colors[role as keyof typeof colors] || "bg-gray-100 text-gray-700";
  };

  const handleToggleUserStatus = (userId: string) => {
    toast({
      title: "Statut modifié",
      description: `Le statut de l'utilisateur ${userId} a été modifié.`,
    });
  };

  const handleDeleteUser = (userId: string) => {
    toast({
      title: "Utilisateur supprimé",
      description: `L'utilisateur ${userId} a été supprimé avec succès.`,
    });
  };

  const handleExportData = () => {
    toast({
      title: "Export en cours",
      description: "Les données sont en cours d'exportation...",
    });
  };

  const handleBackupDatabase = () => {
    toast({
      title: "Sauvegarde lancée",
      description: "La sauvegarde de la base de données a été lancée.",
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Comptes</h1>
            <p className="text-slate-600 dark:text-slate-400">Utilisateurs, permissions et paramètres système</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={() => toast({ title: "Module Utilisateurs", description: "L'ajout d'utilisateurs sera disponible dans la prochaine mise à jour." })}>
          <UserPlus className="w-4 h-4 mr-2" />
          Nouvel Utilisateur
        </Button>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="utilisateurs" className="data-[state=active]:bg-medical-100">
            <User className="w-4 h-4 mr-2" />
            Utilisateurs
          </TabsTrigger>
          <TabsTrigger value="permissions" className="data-[state=active]:bg-medical-100">
            <Shield className="w-4 h-4 mr-2" />
            Permissions
          </TabsTrigger>
          <TabsTrigger value="parametres" className="data-[state=active]:bg-medical-100">
            <Settings className="w-4 h-4 mr-2" />
            Paramètres
          </TabsTrigger>
          <TabsTrigger value="backup" className="data-[state=active]:bg-medical-100">
            <Database className="w-4 h-4 mr-2" />
            Sauvegardes
          </TabsTrigger>
        </TabsList>

        {/* Utilisateurs Tab */}
        <TabsContent value="utilisateurs" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400" />
                  <Input
                    placeholder="Rechercher un utilisateur..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Button variant="outline">
                  <Download className="w-4 h-4 mr-2" />
                  Exporter
                </Button>
              </div>

              <div className="space-y-4">
                {filteredUsers.map((user) => (
                  <Card key={user.id} className="hover-lift">
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white font-bold">
                            {user.nom.split(' ').map(n => n[0]).join('')}
                          </div>
                          <div>
                            <h3 className="font-semibold text-slate-800 dark:text-slate-100">{user.nom}</h3>
                            <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400">
                              <Mail className="w-4 h-4" />
                              <span>{user.email}</span>
                            </div>
                            <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400 mt-1">
                              <span>Dernière connexion: {user.derniereConnexion}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-4">
                          <div className="text-right">
                            <Badge className={getRoleBadge(user.role)}>
                              {user.role}
                            </Badge>
                            <div className="mt-1">
                              <Badge className={getStatusBadge(user.statut)}>
                                {user.statut}
                              </Badge>
                            </div>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleToggleUserStatus(user.id)}
                            >
                              {user.statut === "Actif" ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                            </Button>
                            <Button variant="outline" size="sm">
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => handleDeleteUser(user.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 dark:bg-slate-800/50 rounded-lg">
                        <div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">Spécialité</p>
                          <p className="font-medium">{user.specialite}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">Téléphone</p>
                          <p className="font-medium">{user.telephone}</p>
                        </div>
                        <div>
                          <p className="text-sm text-slate-600 dark:text-slate-400">Permissions</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {user.permissions.map((perm) => (
                              <Badge key={perm} variant="outline" className="text-xs">
                                {perm}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Permissions Tab */}
        <TabsContent value="permissions" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle>Rôles et Permissions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <span className="font-medium">Médecin Chef</span>
                    <Badge className="bg-purple-100 text-purple-700">Admin complet</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <span className="font-medium">Médecin</span>
                    <Badge className="bg-medical-100 text-medical-700">Lecture/Écriture</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <span className="font-medium">Secrétaire</span>
                    <Badge className="bg-blue-100 text-blue-700">Lecture/Écriture limitée</Badge>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <span className="font-medium">IT Support</span>
                    <Badge className="bg-gray-100 text-gray-700">Lecture seule</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle>Permissions Spéciales</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>Suppression des patients</span>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Accès aux statistiques</span>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Gestion des utilisateurs</span>
                    <Switch />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Export des données</span>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Paramètres système</span>
                    <Switch />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Paramètres Tab */}
        <TabsContent value="parametres" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Bell className="w-5 h-5" />
                  <span>Notifications</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>Notifications par email</span>
                    <Switch defaultChecked={systemSettings.notifications.emailNotifications} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Notifications push</span>
                    <Switch defaultChecked={systemSettings.notifications.pushNotifications} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Notifications SMS</span>
                    <Switch defaultChecked={systemSettings.notifications.smsNotifications} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Rappels de RDV</span>
                    <Switch defaultChecked={systemSettings.notifications.appointmentReminders} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Alertes système</span>
                    <Switch defaultChecked={systemSettings.notifications.systemAlerts} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Key className="w-5 h-5" />
                  <span>Sécurité</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span>Authentification 2FA</span>
                    <Switch defaultChecked={systemSettings.security.twoFactorAuth} />
                  </div>
                  <div>
                    <Label>Expiration mot de passe (jours)</Label>
                    <Input 
                      type="number" 
                      defaultValue={systemSettings.security.passwordExpiration}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>Timeout session (minutes)</Label>
                    <Input 
                      type="number" 
                      defaultValue={systemSettings.security.sessionTimeout}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label>Tentatives de connexion max</Label>
                    <Input 
                      type="number" 
                      defaultValue={systemSettings.security.loginAttempts}
                      className="mt-1"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Backup Tab */}
        <TabsContent value="backup" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Database className="w-5 h-5" />
                  <span>Sauvegarde Automatique</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span>Sauvegarde automatique</span>
                  <Switch defaultChecked={systemSettings.database.autoBackup} />
                </div>
                <div>
                  <Label>Fréquence de sauvegarde</Label>
                  <Input 
                    defaultValue={systemSettings.database.backupFrequency}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Période de rétention (jours)</Label>
                  <Input 
                    type="number"
                    defaultValue={systemSettings.database.retentionPeriod}
                    className="mt-1"
                  />
                </div>
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Dernière sauvegarde: {systemSettings.database.lastBackup}
                  </p>
                </div>
                <Button onClick={handleBackupDatabase} className="w-full">
                  <Database className="w-4 h-4 mr-2" />
                  Lancer Sauvegarde Maintenant
                </Button>
              </CardContent>
            </Card>

            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="w-5 h-5" />
                  <span>Import/Export</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <Button variant="outline" className="w-full" onClick={handleExportData}>
                    <Download className="w-4 h-4 mr-2" />
                    Exporter toutes les données
                  </Button>
                  <Button variant="outline" className="w-full">
                    <Upload className="w-4 h-4 mr-2" />
                    Importer des données
                  </Button>
                  <Button variant="outline" className="w-full">
                    <Download className="w-4 h-4 mr-2" />
                    Exporter utilisateurs
                  </Button>
                  <Button variant="outline" className="w-full">
                    <Download className="w-4 h-4 mr-2" />
                    Rapport d'activité
                  </Button>
                </div>
                <div className="mt-4">
                  <Label>Notes de maintenance</Label>
                  <Textarea 
                    placeholder="Notes sur les opérations de maintenance..."
                    className="mt-1"
                    rows={3}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Comptes;
