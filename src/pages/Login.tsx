import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Mail, Lock, Eye, EyeOff, Stethoscope, HeartPulse, Microscope, BrainCircuit } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const formSchema = z.object({
  email: z.string().email({ message: "Adresse e-mail valide requise." }),
  password: z.string().min(1, { message: "Le mot de passe est requis." }),
});

export default function Login() {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const response = await fetch("http://localhost:8000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        throw new Error("Identifiants incorrects");
      }

      const data = await response.json();
      login(data.user, data.token);
      toast.success("Connexion réussie");
      navigate("/");
    } catch (error) {
      toast.error("Erreur de connexion", {
        description: "Vérifiez votre adresse e-mail et votre mot de passe.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] medical-gradient flex w-full relative overflow-y-auto">
      {/* Background generic floating icons */}
      <div className="absolute top-10 left-10 text-white/10 dark:text-white/5">
        <Stethoscope className="w-[clamp(8rem,15vw,13rem)] h-[clamp(8rem,15vw,13rem)] -rotate-12" />
      </div>
      <div className="absolute bottom-20 left-1/4 text-white/10 dark:text-white/5">
        <HeartPulse className="w-[clamp(12rem,25vw,20rem)] h-[clamp(12rem,25vw,20rem)] rotate-45" />
      </div>
      <div className="absolute bottom-30 left-1/3 text-white/10 dark:text-white/5">
        <BrainCircuit className="w-[clamp(6rem,12vw,12rem)] h-[clamp(6rem,12vw,12rem)] -rotate-12" />
      </div>
      <div className="absolute bottom-10 left-10 text-white/10 dark:text-white/5 hidden md:block">
        <Microscope className="w-[clamp(10rem,18vw,16rem)] h-[clamp(10rem,18vw,16rem)] rotate-12" />
      </div>

      {/* Left side graphics (hidden on mobile) */}
      <div className="flex-1 hidden md:flex flex-col justify-center items-center p-12 z-10 text-white">
        <div className="text-center max-w-md">
          <div className="w-[clamp(12rem,22vw,20rem)] h-[clamp(12rem,22vw,20rem)] bg-white rounded-full flex items-center justify-center mx-auto mb-5 border border-white/20 overflow-hidden shadow-2xl">
            <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-4xl font-bold mb-20 font-inter tracking-tight drop-shadow-md">Sina Diag</h1>
          <p className="text-blue-50 text-xl font-light drop-shadow">
            Système expert d'aide à la décision clinique. Connectez-vous pour accéder à vos dossiers et analyses IA.
          </p>
        </div>
      </div>

      {/* Form Card */}
      <div className="w-full md:w-1/2 p-2 sm:p-4 md:p-6 z-10 flex flex-col min-h-[100dvh]">
        <div className="flex-1 w-full bg-background/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/20 dark:border-slate-800 p-6 sm:p-10 lg:p-12 flex flex-col relative overflow-hidden">

          {/* Conteneur principal qui prend tout l'espace et pousse le footer vers le bas */}
          <div className="max-w-[400px] xl:max-w-[450px] w-full mx-auto flex-1 flex flex-col justify-center">

            {/* Logo Mobile */}
            <div className="md:hidden flex flex-col items-center mb-8 text-center">
              <div className="w-[clamp(4rem,12vw,6rem)] h-[clamp(4rem,12vw,6rem)] bg-white rounded-full flex items-center justify-center shadow-lg overflow-hidden mb-4">
                <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
              </div>
              <h1 className="text-3xl font-bold text-foreground">Sina Diag</h1>
            </div>

            {/* Titre Bienvenue */}
            <div className="mb-8 text-center md:text-left">
              <h2 className="text-4xl font-bold text-foreground mb-2 tracking-tight">Bienvenue</h2>
              <p className="text-muted-foreground text-lg">Entrez vos identifiants pour continuer.</p>
            </div>

            {/* Formulaire */}
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 flex flex-col">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-base">Adresse e-mail</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input placeholder="exemple@hopital.dz" className="pl-10 h-12 text-base rounded-xl bg-white text-black placeholder:text-gray-400" {...field} />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex justify-between items-center mb-1">
                        <FormLabel className="text-base">Mot de passe</FormLabel>
                        <Link to="/forgot-password" className="text-sm font-medium text-primary hover:text-primary/80 transition-colors">Mot de passe oublié ?</Link>
                      </div>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                          <Input
                            type={showPassword ? "text" : "password"}
                            placeholder="••••••••"
                            className="pl-10 pr-10 h-12 text-base rounded-xl bg-white text-black placeholder:text-gray-400"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                          >
                            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Bouton espacé avec mt-10 */}
                <Button type="submit" className="w-full h-12 text-lg rounded-xl font-medium shadow-md transition-all hover:shadow-lg active:scale-[0.98] mt-10" disabled={isLoading}>
                  {isLoading ? "Connexion..." : "Se connecter"}
                </Button>
              </form>
            </Form>
          </div>

          {/* Footer (Pas de compte ?) collé tout en bas */}
          <div className="mt-auto pt-6 text-center">
            <p className="text-muted-foreground text-sm">
              Vous n'avez pas de compte ?{" "}
              <Link to="/register" className="text-primary font-semibold hover:underline">
                Demander un accès professionnel
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
