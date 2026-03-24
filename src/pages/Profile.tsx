import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { User, Mail, ShieldAlert, KeyRound } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { toast } from "sonner";

const profileSchema = z.object({
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.string().email(),
});

export default function Profile() {
  const { user } = useAuth();
  const [isEditing, setIsEditing] = useState(false);

  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      email: user?.email || "",
    },
  });

  function onSubmit(values: z.infer<typeof profileSchema>) {
    toast.success("Profil mis à jour", {
      description: "Vos modifications ont été enregistrées avec succès."
    });
    setIsEditing(false);
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-5 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Mon Profil</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-2">
          Gérez vos informations personnelles et vos paramètres de sécurité.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {/* Résumé du Profil */}
        <Card className="md:col-span-1 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardContent className="pt-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-24 h-24 bg-gradient-to-br from-blue-500 to-sky-400 rounded-full flex items-center justify-center text-white text-3xl font-bold mb-4 shadow-md">
                {user?.firstName?.charAt(0) || "U"}{user?.lastName?.charAt(0) || ""}
              </div>
              <h2 className="text-xl font-bold dark:text-white">{user?.firstName} {user?.lastName}</h2>
              <p className="text-primary font-medium mt-1">{user?.role || "Professionnel de Santé"}</p>
              <div className="flex items-center text-sm text-slate-500 dark:text-slate-400 mt-2">
                <Mail className="w-4 h-4 mr-2" />
                {user?.email}
              </div>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800">
              <div className="flex justify-between text-sm mb-3">
                <span className="text-slate-500 dark:text-slate-400">Statut du compte</span>
                <span className="text-green-600 dark:text-green-400 font-medium flex items-center">
                  <ShieldAlert className="w-4 h-4 mr-1" /> Vérifié
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500 dark:text-slate-400">Dernière connexion</span>
                <span className="dark:text-slate-300">Aujourd'hui</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Formulaire de modification */}
        <Card className="md:col-span-2 border-slate-200 dark:border-slate-800 shadow-sm bg-white dark:bg-slate-900">
          <CardHeader>
            <CardTitle>Informations Personnelles</CardTitle>
            <CardDescription>
              Mettez à jour vos informations de contact professionnelles.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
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
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Adresse e-mail</FormLabel>
                      <FormControl>
                        <Input {...field} disabled={!isEditing} className="bg-slate-50 dark:bg-slate-800" />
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
                      <Button type="button" variant="outline" onClick={() => {
                        form.reset();
                        setIsEditing(false);
                      }}>
                        Annuler
                      </Button>
                      <Button type="submit">
                        Sauvegarder
                      </Button>
                    </>
                  )}
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        <Card className="md:col-span-3 border-red-100 dark:border-red-900 shadow-sm bg-white dark:bg-slate-900 mt-4">
          <CardHeader>
            <CardTitle className="text-red-600 dark:text-red-400 flex items-center">
              <KeyRound className="w-5 h-5 mr-2" />
              Sécurité et Authentification
            </CardTitle>
          </CardHeader>
          <CardContent className="flex justify-between items-center">
            <div>
              <p className="font-medium dark:text-white">Authentification à deux facteurs (2FA)</p>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Sécurisez l'accès à vos dossiers patients en activant le 2FA.
              </p>
            </div>
            <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-900/20">
              Activer 2FA
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
