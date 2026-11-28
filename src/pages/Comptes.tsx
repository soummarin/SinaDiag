import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Search,
  Settings,
  User as UserIcon,
  Shield,
  Key,
  Mail,
  Bell,
  Database,
  Download,
  Trash2,
  Edit,
  UserPlus,
  Lock,
  Unlock,
  Save,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, ApiError, downloadCsv, downloadTextFile } from "@/lib/api";
import type { SystemSettings, User } from "@/types/medical";

const DEFAULT_SETTINGS: SystemSettings = {
  notifications: {
    emailNotifications: true,
    pushNotifications: true,
    smsNotifications: false,
    appointmentReminders: true,
    systemAlerts: true,
  },
  security: {
    twoFactorAuth: true,
    passwordExpiration: 90,
    sessionTimeout: 30,
    loginAttempts: 5,
  },
  permissions: {
    allowPatientDeletion: true,
    allowStatsAccess: true,
    allowUserManagement: false,
    allowDataExport: true,
    allowSystemSettings: false,
  },
  database: {
    autoBackup: true,
    backupFrequency: "daily",
    retentionPeriod: 365,
    lastBackup: null,
    maintenanceNotes: "",
  },
};

const Comptes = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("utilisateurs");
  const { user: currentUser } = useAuth();
  const [usersList, setUsersList] = useState<User[]>([]);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [isLoading, setIsLoading] = useState(true);
  const [isForbidden, setIsForbidden] = useState(false);

  const [isNewUserOpen, setIsNewUserOpen] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    role: "Médecin",
    password: "",
    is_admin: false,
  });

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    firstName: "",
    lastName: "",
    role: "",
    is_admin: false,
  });

  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);

  const loadAdminData = useCallback(async () => {
    setIsLoading(true);
    setIsForbidden(false);
    try {
      const [fetchedUsers, fetchedSettings] = await Promise.all([
        apiFetch<User[]>("/api/auth/users"),
        apiFetch<SystemSettings>("/api/admin/settings"),
      ]);
      setUsersList(fetchedUsers);
      setSettings(fetchedSettings);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setIsForbidden(true);
      } else {
        const msg = err instanceof ApiError ? err.message : "Impossible de charger les comptes.";
        toast.error(msg);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const filteredUsers = usersList.filter((u) => {
    const q = searchTerm.toLowerCase();
    const fullName = `${u.firstName || ""} ${u.lastName || ""} ${u.full_name || ""}`.toLowerCase();
    return fullName.includes(q) || (u.email || "").toLowerCase().includes(q) || (u.role || "").toLowerCase().includes(q);
  });

  const handleToggleUserStatus = async (userId: string) => {
    if (userId === currentUser?.id) {
      toast.error("Vous ne pouvez pas modifier votre propre statut.");
      return;
    }
    try {
      const updated = await apiFetch<User>(`/api/auth/users/${userId}/status`, { method: "PATCH" });
      setUsersList((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      toast.success(updated.is_active ? "Compte activé." : "Compte bloqué.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur de mise à jour.";
      toast.error(msg);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    try {
      await apiFetch(`/api/auth/users/${userId}`, { method: "DELETE" });
      setUsersList((prev) => prev.filter((u) => u.id !== userId));
      toast.success("Utilisateur supprimé définitivement.");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de supprimer l'utilisateur.";
      toast.error(msg);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<User>("/api/auth/users", {
        method: "POST",
        body: newUserForm,
      });
      setUsersList((prev) => [...prev, created]);
      setIsNewUserOpen(false);
      setNewUserForm({ firstName: "", lastName: "", email: "", role: "Médecin", password: "", is_admin: false });
      toast.success("Nouvel utilisateur créé !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur lors de la création.";
      toast.error(msg);
    }
  };

  const openEditUser = (u: User) => {
    setEditingUser(u);
    setEditUserForm({
      firstName: u.firstName || "",
      lastName: u.lastName || "",
      role: u.role || "",
      is_admin: !!u.is_admin,
    });
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      const updated = await apiFetch<User>(`/api/auth/users/${editingUser.id}`, {
        method: "PUT",
        body: editUserForm,
      });
      setUsersList((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      setEditingUser(null);
      toast.success("Utilisateur mis à jour !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Erreur de mise à jour.";
      toast.error(msg);
    }
  };

  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    try {
      const updated = await apiFetch<SystemSettings>("/api/admin/settings", {
        method: "PUT",
        body: settings,
      });
      setSettings(updated);
      toast.success("Paramètres système sauvegardés !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible de sauvegarder les paramètres.";
      toast.error(msg);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleBackupDatabase = async () => {
    setIsBackingUp(true);
    try {
      const res = await apiFetch<{ message: string; filename: string; timestamp: string }>("/api/admin/backup", {
        method: "POST",
      });
      setSettings((prev) => ({
        ...prev,
        database: { ...prev.database, lastBackup: res.timestamp },
      }));
      toast.success(res.message, { description: `Fichier : ${res.filename}` });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Échec de la sauvegarde.";
      toast.error(msg);
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleExportAllData = async () => {
    try {
      const bundle = await apiFetch<Record<string, unknown>>("/api/admin/export");
      downloadTextFile(
        `sinadiag_export_${new Date().toISOString().slice(0, 10)}.json`,
        JSON.stringify(bundle, null, 2),
        "application/json;charset=utf-8"
      );
      toast.success("Export complet téléchargé !");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Impossible d'exporter les données.";
      toast.error(msg);
    }
  };

  const handleExportUsersCsv = () => {
    downloadCsv(
      "utilisateurs_sinadiag.csv",
      ["ID", "Nom", "Email", "Rôle", "Admin", "Actif", "2FA"],
      filteredUsers.map((u) => [
        u.id,
        `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.full_name || "",
        u.email,
        u.role,
        u.is_admin ? "Oui" : "Non",
        u.is_active !== false ? "Actif" : "Bloqué",
        u.two_fa_enabled ? "Activé" : "Désactivé",
      ])
    );
    toast.success("Liste des utilisateurs exportée !");
  };

  if (isForbidden) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Comptes</h1>
            <p className="text-slate-600 dark:text-slate-400">Administration des utilisateurs et paramètres système</p>
          </div>
        </div>
        <Card className="border-0 medical-shadow">
          <CardContent className="p-12 text-center space-y-4">
            <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
            <h2 className="text-xl font-semibold">Accès réservé aux administrateurs</h2>
            <p className="text-muted-foreground max-w-md mx-auto">
              Votre compte ({currentUser?.role}) ne dispose pas des privilèges <strong>Médecin chef / Admin</strong> requis pour gérer les utilisateurs et la configuration système.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-4">
          <SidebarTrigger />
          <div>
            <h1 className="text-3xl font-bold text-slate-800 dark:text-slate-100">Gestion des Comptes</h1>
            <p className="text-slate-600 dark:text-slate-400">Utilisateurs, permissions et paramètres système</p>
          </div>
        </div>
        <Button className="medical-gradient hover:opacity-90" onClick={() => setIsNewUserOpen(true)}>
          <UserPlus className="w-4 h-4 mr-2" />
          Nouvel Utilisateur
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full md:w-auto grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
          <TabsTrigger value="utilisateurs" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            <UserIcon className="w-4 h-4 mr-2" />
            Utilisateurs
          </TabsTrigger>
          <TabsTrigger value="permissions" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            <Shield className="w-4 h-4 mr-2" />
            Permissions
          </TabsTrigger>
          <TabsTrigger value="parametres" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            <Settings className="w-4 h-4 mr-2" />
            Paramètres
          </TabsTrigger>
          <TabsTrigger value="backup" className="data-[state=active]:bg-medical-100 data-[state=active]:text-slate-900">
            <Database className="w-4 h-4 mr-2" />
            Sauvegardes
          </TabsTrigger>
        </TabsList>

        <TabsContent value="utilisateurs" className="space-y-6">
          <Card className="border-0 medical-shadow">
            <CardContent className="p-6">
              <div className="flex flex-col md:flex-row gap-4 mb-6">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    placeholder="Rechercher un utilisateur..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Button variant="outline" onClick={handleExportUsersCsv}>
                  <Download className="w-4 h-4 mr-2" />
                  Exporter
                </Button>
              </div>

              {isLoading ? (
                <div className="py-10 text-center text-muted-foreground">Chargement...</div>
              ) : (
                <div className="space-y-4">
                  {filteredUsers.map((u) => {
                    const displayName =
                      `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.full_name || "Utilisateur";
                    const initials = displayName
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((n) => n[0]?.toUpperCase() || "")
                      .join("") || "U";
                    const isActive = u.is_active !== false;

                    return (
                      <Card key={u.id} className="hover-lift">
                        <CardContent className="p-6">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-center space-x-4">
                              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-medical-500 to-medical-600 flex items-center justify-center text-white font-bold shrink-0">
                                {initials}
                              </div>
                              <div>
                                <h3 className="font-semibold text-slate-800 dark:text-slate-100">{displayName}</h3>
                                <div className="flex items-center space-x-2 text-sm text-slate-600 dark:text-slate-400">
                                  <Mail className="w-4 h-4" />
                                  <span>{u.email}</span>
                                </div>
                                <div className="text-xs text-muted-foreground mt-1">
                                  Dernière connexion :{" "}
                                  {u.last_login_at ? new Date(u.last_login_at).toLocaleString("fr-FR") : "Jamais"}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-3">
                              <div className="text-right space-x-1">
                                <Badge className="bg-medical-100 text-medical-700 dark:bg-sky-900/40 dark:text-sky-300">
                                  {u.role || "Médecin"}
                                </Badge>
                                {u.is_admin && (
                                  <Badge className="bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                                    Admin
                                  </Badge>
                                )}
                                <Badge
                                  className={
                                    !isActive
                                      ? "bg-red-100 text-red-700"
                                      : u.two_fa_enabled
                                        ? "bg-green-100 text-green-700"
                                        : "bg-blue-100 text-blue-700"
                                  }
                                >
                                  {!isActive ? "Bloqué" : u.two_fa_enabled ? "Sécurisé (2FA)" : "Actif"}
                                </Badge>
                              </div>

                              <div className="flex items-center space-x-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  aria-label={isActive ? "Bloquer l'utilisateur" : "Débloquer l'utilisateur"}
                                  onClick={() => handleToggleUserStatus(u.id)}
                                >
                                  {!isActive ? <Lock className="w-4 h-4 text-red-500" /> : <Unlock className="w-4 h-4 text-green-500" />}
                                </Button>
                                <Button variant="outline" size="sm" aria-label={`Modifier ${displayName}`} onClick={() => openEditUser(u)}>
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="outline" size="sm" aria-label={`Supprimer ${displayName}`}>
                                      <Trash2 className="w-4 h-4 text-red-600" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Supprimer {displayName} ?</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Cette action supprimera définitivement ce compte utilisateur.
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Annuler</AlertDialogCancel>
                                      <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => handleDeleteUser(u.id)}>
                                        Supprimer
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="permissions" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle>Rôles et Permissions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <span className="font-medium">Médecin Chef / Admin</span>
                  <Badge className="bg-purple-100 text-purple-700">Admin complet</Badge>
                </div>
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <span className="font-medium">Médecin / Spécialiste</span>
                  <Badge className="bg-medical-100 text-medical-700">Lecture/Écriture dossiers</Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle>Permissions Spéciales</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span>Suppression des patients</span>
                  <Switch
                    checked={settings.permissions.allowPatientDeletion}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, permissions: { ...s.permissions, allowPatientDeletion: v } }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Accès aux statistiques</span>
                  <Switch
                    checked={settings.permissions.allowStatsAccess}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, permissions: { ...s.permissions, allowStatsAccess: v } }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Export des données</span>
                  <Switch
                    checked={settings.permissions.allowDataExport}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, permissions: { ...s.permissions, allowDataExport: v } }))
                    }
                  />
                </div>
                <Button onClick={handleSaveSettings} disabled={isSavingSettings} className="w-full">
                  <Save className="w-4 h-4 mr-2" />
                  {isSavingSettings ? "Sauvegarde..." : "Enregistrer les permissions"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="parametres" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Bell className="w-5 h-5" />
                  <span>Notifications</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span>Notifications par email</span>
                  <Switch
                    checked={settings.notifications.emailNotifications}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, notifications: { ...s.notifications, emailNotifications: v } }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Rappels de RDV</span>
                  <Switch
                    checked={settings.notifications.appointmentReminders}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, notifications: { ...s.notifications, appointmentReminders: v } }))
                    }
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span>Alertes système</span>
                  <Switch
                    checked={settings.notifications.systemAlerts}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, notifications: { ...s.notifications, systemAlerts: v } }))
                    }
                  />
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
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span>Politique 2FA recommandée</span>
                  <Switch
                    checked={settings.security.twoFactorAuth}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, security: { ...s.security, twoFactorAuth: v } }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="timeout-session">Timeout session (minutes)</Label>
                  <Input
                    id="timeout-session"
                    type="number"
                    value={settings.security.sessionTimeout}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        security: { ...s.security, sessionTimeout: Number(e.target.value) || 30 },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="max-attempts">Tentatives de connexion max</Label>
                  <Input
                    id="max-attempts"
                    type="number"
                    value={settings.security.loginAttempts}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        security: { ...s.security, loginAttempts: Number(e.target.value) || 5 },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <Button onClick={handleSaveSettings} disabled={isSavingSettings} className="w-full mt-2">
                  <Save className="w-4 h-4 mr-2" />
                  {isSavingSettings ? "Sauvegarde..." : "Enregistrer les paramètres"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="backup" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Database className="w-5 h-5" />
                  <span>Sauvegarde Base SQLite</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span>Sauvegarde automatique</span>
                  <Switch
                    checked={settings.database.autoBackup}
                    onCheckedChange={(v) =>
                      setSettings((s) => ({ ...s, database: { ...s.database, autoBackup: v } }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="backup-freq">Fréquence de sauvegarde</Label>
                  <Input
                    id="backup-freq"
                    value={settings.database.backupFrequency}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        database: { ...s.database, backupFrequency: e.target.value },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Dernière sauvegarde :{" "}
                    {settings.database.lastBackup
                      ? new Date(settings.database.lastBackup).toLocaleString("fr-FR")
                      : "Aucune effectuée"}
                  </p>
                </div>
                <Button onClick={handleBackupDatabase} disabled={isBackingUp} className="w-full">
                  <Database className="w-4 h-4 mr-2" />
                  {isBackingUp ? "Sauvegarde en cours..." : "Lancer Sauvegarde Maintenant"}
                </Button>
              </CardContent>
            </Card>

            <Card className="border-0 medical-shadow">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Download className="w-5 h-5" />
                  <span>Export & Maintenance</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full" onClick={handleExportAllData}>
                  <Download className="w-4 h-4 mr-2" />
                  Exporter toutes les données (JSON)
                </Button>
                <Button variant="outline" className="w-full" onClick={handleExportUsersCsv}>
                  <Download className="w-4 h-4 mr-2" />
                  Exporter les utilisateurs (CSV)
                </Button>
                <div>
                  <Label htmlFor="maint-notes">Notes de maintenance</Label>
                  <Textarea
                    id="maint-notes"
                    value={settings.database.maintenanceNotes || ""}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        database: { ...s.database, maintenanceNotes: e.target.value },
                      }))
                    }
                    placeholder="Notes sur les opérations de maintenance..."
                    className="mt-1"
                    rows={3}
                  />
                </div>
                <Button variant="secondary" className="w-full" onClick={handleSaveSettings} disabled={isSavingSettings}>
                  <Save className="w-4 h-4 mr-2" />
                  Sauvegarder les notes
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* New User Modal */}
      <Dialog open={isNewUserOpen} onOpenChange={setIsNewUserOpen}>
        <DialogContent className="bg-white dark:bg-slate-900 max-w-md">
          <DialogHeader>
            <DialogTitle>Créer un utilisateur</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateUser} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="nu-first">Prénom *</Label>
                <Input
                  id="nu-first"
                  value={newUserForm.firstName}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, firstName: e.target.value }))}
                  required
                />
              </div>
              <div>
                <Label htmlFor="nu-last">Nom *</Label>
                <Input
                  id="nu-last"
                  value={newUserForm.lastName}
                  onChange={(e) => setNewUserForm((f) => ({ ...f, lastName: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div>
              <Label htmlFor="nu-email">Email *</Label>
              <Input
                id="nu-email"
                type="email"
                value={newUserForm.email}
                onChange={(e) => setNewUserForm((f) => ({ ...f, email: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="nu-role">Rôle / Spécialité *</Label>
              <Input
                id="nu-role"
                value={newUserForm.role}
                onChange={(e) => setNewUserForm((f) => ({ ...f, role: e.target.value }))}
                required
              />
            </div>
            <div>
              <Label htmlFor="nu-pwd">Mot de passe (8 caractères min.) *</Label>
              <Input
                id="nu-pwd"
                type="password"
                minLength={8}
                value={newUserForm.password}
                onChange={(e) => setNewUserForm((f) => ({ ...f, password: e.target.value }))}
                required
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="nu-admin">Privilèges Administrateur</Label>
              <Switch
                id="nu-admin"
                checked={newUserForm.is_admin}
                onCheckedChange={(v) => setNewUserForm((f) => ({ ...f, is_admin: v }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsNewUserOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" className="medical-gradient">
                Créer
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Modal */}
      <Dialog open={!!editingUser} onOpenChange={(open) => !open && setEditingUser(null)}>
        <DialogContent className="bg-white dark:bg-slate-900 max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier l'utilisateur {editingUser?.id}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateUser} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="eu-first">Prénom</Label>
                <Input
                  id="eu-first"
                  value={editUserForm.firstName}
                  onChange={(e) => setEditUserForm((f) => ({ ...f, firstName: e.target.value }))}
                />
              </div>
              <div>
                <Label htmlFor="eu-last">Nom</Label>
                <Input
                  id="eu-last"
                  value={editUserForm.lastName}
                  onChange={(e) => setEditUserForm((f) => ({ ...f, lastName: e.target.value }))}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="eu-role">Rôle / Spécialité</Label>
              <Input
                id="eu-role"
                value={editUserForm.role}
                onChange={(e) => setEditUserForm((f) => ({ ...f, role: e.target.value }))}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="eu-admin">Administrateur</Label>
              <Switch
                id="eu-admin"
                checked={editUserForm.is_admin}
                onCheckedChange={(v) => setEditUserForm((f) => ({ ...f, is_admin: v }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                Annuler
              </Button>
              <Button type="submit" className="medical-gradient">
                Sauvegarder
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Comptes;
