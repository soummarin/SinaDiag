import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Mail, ShieldAlert, KeyRound, Trash2, AlertTriangle, Camera, CheckCircle2, X, Lock, Bell } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";
import { apiFetch, ApiError, getAssetUrl } from "@/lib/api";
import type { NotificationPreferences, User } from "@/types/medical";

const profileSchema = z.object({
  firstName: z.string().min(2, "Le prénom doit contenir au moins 2 caractères."),
  lastName: z.string().min(2, "Le nom doit contenir au moins 2 caractères."),
  role: z.string().min(2, "La spécialité est requise."),
  email: z.string().email(),
});

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [isUpdating2FA, setIsUpdating2FA] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const navigate = useNavigate();

  const defaultPrefs: NotificationPreferences = {
    email_alerts: true,
    result_notifications: true,
    appointment_reminders: true,
    product_updates: false,
  };
  const prefs = user?.notification_preferences ?? defaultPrefs;

  const handleTogglePreference = async (key: keyof NotificationPreferences) => {
    if (!user?.id || isSavingPrefs) return;
    const nextPrefs: NotificationPreferences = {
      ...prefs,
      [key]: !prefs[key],
    };
    setIsSavingPrefs(true);
    try {
      const data = await apiFetch<{ notification_preferences: NotificationPreferences }>("/api/auth/preferences", {
        method: "PUT",
        body: nextPrefs,
      });
      updateUser({ ...user, notification_preferences: data.notification_preferences });
      toast.success("Préférences de notification mises à jour");
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible de mettre à jour les préférences.";
      toast.error("Erreur", { description: msg });
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      role: user?.role || "",
      email: user?.email || "",
    },
  });

  useEffect(() => {
    if (user) {
      form.reset({
        firstName: user.firstName || "",
        lastName: user.lastName || "",
        role: user.role || "",
        email: user.email || "",
      });
    }
  }, [user, form]);

  const handleDeleteAccount = async () => {
    if (!user?.id || !deletePassword) return;
    setIsDeleting(true);
    try {
      const verifyData = await apiFetch<{ valid: boolean }>("/api/auth/account/verify-delete", {
        method: "POST",
        body: { user_id: user.id, password: deletePassword },
      });

      if (!verifyData.valid) {
        toast.error("Mot de passe incorrect", {
          description: "Veuillez vérifier votre mot de passe pour confirmer la suppression.",
        });
        return;
      }

      await apiFetch(`/api/auth/account/${user.id}`, { method: "DELETE" });
      toast.success("Compte supprimé", { description: "Votre compte a été définitivement supprimé." });
      logout();
      navigate("/login");
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible de supprimer le compte.";
      toast.error("Erreur", { description: msg });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggle2FA = async () => {
    if (!user?.id) return;
    setIsUpdating2FA(true);
    try {
      const newVal = !user.two_fa_enabled;
      const data = await apiFetch<{ user: User }>("/api/auth/profile", {
        method: "PUT",
        body: { user_id: user.id, two_fa_enabled: newVal },
      });
      if (data.user) {
        updateUser(data.user);
        toast.success(newVal ? "2FA Activé" : "2FA Désactivé", {
          description: newVal
            ? "Un code de vérification par e-mail sera demandé à chaque connexion."
            : "La protection 2FA a été retirée.",
        });
      }
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible de mettre à jour le 2FA.";
      toast.error("Erreur", { description: msg });
    } finally {
      setIsUpdating2FA(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Format invalide", { description: "Formats acceptés : JPG, PNG ou WebP." });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Fichier trop volumineux", { description: "La taille maximale autorisée est de 2 Mo." });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      try {
        const data = await apiFetch<{ user: User }>("/api/auth/profile", {
          method: "PUT",
          body: { user_id: user.id, avatar_url: base64String },
        });
        if (data.user) {
          updateUser(data.user);
          toast.success("Photo de profil mise à jour !");
        }
      } catch (error) {
        const msg = error instanceof ApiError ? error.message : "Impossible de sauvegarder la photo.";
        toast.error("Erreur", { description: msg });
      }
    };
    reader.readAsDataURL(file);
  };

  async function onSubmit(values: z.infer<typeof profileSchema>) {
    if (!user?.id) return;
    setIsSavingProfile(true);
    try {
      const data = await apiFetch<{ user: User }>("/api/auth/profile", {
        method: "PUT",
        body: {
          user_id: user.id,
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          role: values.role.trim(),
        },
      });
      if (data.user) {
        updateUser(data.user);
        toast.success("Profil mis à jour");
        setIsEditing(false);
      }
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible de sauvegarder les modifications.";
      toast.error("Erreur", { description: msg });
    } finally {
      setIsSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error("Le nouveau mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error("Les mots de passe ne correspondent pas.");
      return;
    }
    setIsChangingPassword(true);
    try {
      await apiFetch("/api/auth/change-password", {
        method: "POST",
        body: { current_password: currentPassword, new_password: newPassword },
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      toast.success("Mot de passe modifié avec succès.");
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible de changer le mot de passe.";
      toast.error("Erreur", { description: msg });
    } finally {
      setIsChangingPassword(false);
    }
  }

  const avatarSrc = getAssetUrl(user?.avatar_url);

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-fade-in">
      <div className="flex items-center gap-4">
        <SidebarTrigger />
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Mon Profil</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            Gérez vos informations personnelles et vos paramètres de sécurité.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Profile Summary */}
        <Card className="md:col-span-1 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardContent className="pt-8 px-6">
            <div className="flex flex-col items-center text-center">
              <div className="relative group mb-6">
                <div className="w-28 h-28 bg-gradient-to-br from-blue-500 to-sky-400 rounded-full flex items-center justify-center text-white text-4xl font-bold border-4 border-white dark:border-slate-800 shadow-xl overflow-hidden transition-transform duration-300 group-hover:scale-105">
                  {avatarSrc ? (
                    <img src={avatarSrc} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span>
                      {user?.firstName?.charAt(0) || "U"}
                      {user?.lastName?.charAt(0) || ""}
                    </span>
                  )}
                </div>
                <label
                  className="absolute bottom-0 right-0 p-2 bg-primary text-white rounded-full shadow-lg cursor-pointer transform translate-x-2 translate-y-2 hover:bg-primary/90 transition-all"
                  aria-label="Changer la photo de profil"
                >
                  <Camera className="w-4 h-4" />
                  <input type="file" className="hidden" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarChange} />
                </label>
              </div>
              <h2 className="text-2xl font-bold dark:text-white leading-none mb-1">
                {user?.firstName && user?.lastName ? `${user.firstName} ${user.lastName}` : user?.full_name || "Utilisateur"}
              </h2>
              <p className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 mt-2">
                {user?.role || "Professionnel de Santé"}
              </p>
              <div className="flex items-center justify-center text-sm text-slate-500 dark:text-slate-400 mt-4 bg-slate-50 dark:bg-slate-800/50 py-2 px-4 rounded-xl w-full">
                <Mail className="w-4 h-4 mr-2 shrink-0" />
                <span className="truncate">{user?.email}</span>
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">Statut du compte</span>
                <span className="text-green-600 dark:text-green-400 font-medium flex items-center">
                  <ShieldAlert className="w-4 h-4 mr-1" /> Vérifié
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">Dernière connexion</span>
                <span className="dark:text-slate-300">
                  {user?.last_login_at ? new Date(user.last_login_at).toLocaleDateString("fr-FR") : "Aujourd'hui"}
                </span>
              </div>
              {user?.two_fa_enabled && (
                <div className="flex justify-between items-center text-sm pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center">
                    <KeyRound className="w-4 h-4 mr-2" /> 2FA
                  </span>
                  <Button
                    onClick={handleToggle2FA}
                    disabled={isUpdating2FA}
                    variant="ghost"
                    size="sm"
                    className="text-green-600 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900/20 h-auto py-1 px-2 text-xs font-bold"
                  >
                    {isUpdating2FA ? "..." : <><CheckCircle2 className="w-3 h-3 mr-1" /> Activé (Désactiver)</>}
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Edit Info Form */}
        <Card className="md:col-span-2 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader>
            <CardTitle>Informations Personnelles</CardTitle>
            <CardDescription>Mettez à jour vos informations professionnelles.</CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Prénom</FormLabel>
                        <FormControl>
                          <Input {...field} disabled={!isEditing} className="bg-slate-50 dark:bg-slate-800" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nom</FormLabel>
                        <FormControl>
                          <Input {...field} disabled={!isEditing} className="bg-slate-50 dark:bg-slate-800" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Spécialité / Rôle</FormLabel>
                      <FormControl>
                        <Input {...field} disabled={!isEditing || !!user?.is_admin} className="bg-slate-50 dark:bg-slate-800" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Adresse e-mail (identifiant du compte)</FormLabel>
                      <FormControl>
                        <Input {...field} disabled className="bg-slate-100 dark:bg-slate-800/60 opacity-80" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex justify-end pt-4 gap-2">
                  {!isEditing ? (
                    <Button type="button" onClick={() => setIsEditing(true)}>
                      Modifier le profil
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          form.reset();
                          setIsEditing(false);
                        }}
                      >
                        Annuler
                      </Button>
                      <Button type="submit" disabled={isSavingProfile}>
                        {isSavingProfile ? "Enregistrement..." : "Sauvegarder"}
                      </Button>
                    </>
                  )}
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card className="md:col-span-3 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-medical-600" />
              <span>Changer le mot de passe</span>
            </CardTitle>
            <CardDescription>Utilisez un mot de passe unique d'au moins 8 caractères.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
              <div className="space-y-2">
                <Label htmlFor="current-password">Mot de passe actuel</Label>
                <Input
                  id="current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="new-password">Nouveau mot de passe</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm-new-password">Confirmer</Label>
                <Input
                  id="confirm-new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={isChangingPassword}>
                {isChangingPassword ? "Mise à jour..." : "Mettre à jour"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Notification Preferences */}
        <Card className="md:col-span-3 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-medical-600" aria-hidden="true" />
              <span>Préférences de notification</span>
            </CardTitle>
            <CardDescription>
              Synchronisées avec votre compte sur l'application web et mobile.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {(
              [
                {
                  key: "email_alerts",
                  label: "Alertes de sécurité par e-mail",
                  desc: "Connexions, codes OTP et modifications du compte.",
                },
                {
                  key: "result_notifications",
                  label: "Résultats d'examens et consultations",
                  desc: "Notifications lors de nouvelles analyses IA ou examens.",
                },
                {
                  key: "appointment_reminders",
                  label: "Rappels de rendez-vous",
                  desc: "Alertes avant les consultations programmées.",
                },
                {
                  key: "product_updates",
                  label: "Mises à jour SinaDiag",
                  desc: "Nouvelles versions de modèles et améliorations cliniques.",
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 p-3 rounded-xl border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div>
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">
                    {item.label}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  disabled={isSavingPrefs}
                  onChange={() => handleTogglePreference(item.key)}
                  className="mt-1 h-4 w-4 accent-medical-600 rounded"
                />
              </label>
            ))}
          </CardContent>
        </Card>

        {/* 2FA Promotion Card when disabled */}
        {!user?.two_fa_enabled && (
          <Card className="md:col-span-3 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
            <CardHeader>
              <CardTitle className="text-primary flex items-center">
                <KeyRound className="w-5 h-5 mr-2" />
                Sécurité et Authentification
              </CardTitle>
              <CardDescription>
                Le 2FA (Authentification à deux facteurs) ajoute une couche de sécurité pour protéger les dossiers médicaux.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-blue-50/30 dark:bg-blue-900/10 rounded-b-xl border-t border-slate-100 dark:border-slate-800 p-6">
              <div>
                <p className="font-semibold dark:text-white">Authentification à deux facteurs (2FA)</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md">
                  Un code de vérification à 6 chiffres sera envoyé par e-mail lors de votre connexion.
                </p>
              </div>
              <Button
                onClick={handleToggle2FA}
                disabled={isUpdating2FA}
                variant="outline"
                className="border-primary text-primary hover:bg-primary/5 font-bold"
              >
                {isUpdating2FA ? "Chargement..." : "Activer le 2FA"}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Danger Zone */}
        <div className="md:col-span-3 pt-4 border-t border-slate-200 dark:border-slate-800">
          <div className="flex flex-col items-center justify-center p-6 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
            <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">Besoin de quitter SinaDiag définitivement ?</p>
            <Button
              variant="outline"
              onClick={() => setShowDeleteModal(true)}
              className="text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 dark:border-red-900/30 dark:hover:bg-red-900/10 font-bold px-8"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Supprimer mon compte
            </Button>
          </div>
        </div>
      </div>

      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
        >
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-6">
              <div className="flex justify-between items-center mb-6">
                <div className="p-3 bg-red-100 dark:bg-red-900/30 rounded-2xl">
                  <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
                </div>
                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={() => setShowDeleteModal(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <h3 id="delete-account-title" className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
                Supprimer le compte ?
              </h3>
              <p className="text-slate-600 dark:text-slate-400 mb-6">
                Cette action est <span className="font-bold text-red-600">irréversible</span>. Toutes vos données associées seront supprimées.
              </p>

              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="delete-pwd" className="text-sm font-semibold">
                    Entrez votre mot de passe pour confirmer
                  </label>
                  <Input
                    id="delete-pwd"
                    type="password"
                    autoComplete="current-password"
                    placeholder="Votre mot de passe"
                    className="h-12 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Button variant="outline" onClick={() => setShowDeleteModal(false)} className="h-12 rounded-xl">
                    Annuler
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={handleDeleteAccount}
                    disabled={isDeleting || !deletePassword}
                    className="h-12 rounded-xl bg-red-600 hover:bg-red-700 font-bold"
                  >
                    {isDeleting ? "Suppression..." : "Confirmer"}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
