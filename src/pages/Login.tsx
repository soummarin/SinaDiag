import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Stethoscope,
  HeartPulse,
  Microscope,
  BrainCircuit,
  KeyRound,
  ArrowLeft,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, ApiError } from "@/lib/api";
import type { User } from "@/types/medical";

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

interface LoginResponse {
  requires_2fa?: boolean;
  email?: string;
  token?: string;
  user?: User;
  message?: string;
}

export default function Login() {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [twoFaEmail, setTwoFaEmail] = useState<string | null>(null);
  const [twoFaCode, setTwoFaCode] = useState("");
  const { login } = useAuth();
  const navigate = useNavigate();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const currentEmail = form.watch("email");

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      const data = await apiFetch<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: values,
        skipAuthRedirect: true,
      });

      if (data.requires_2fa) {
        setTwoFaEmail(data.email || values.email);
        toast.info("Vérification 2FA requise", {
          description: "Un code à 6 chiffres a été envoyé à votre adresse e-mail.",
        });
        return;
      }

      if (data.token && data.user) {
        login(data.token, data.user);
        toast.success("Connexion réussie");
        navigate("/");
      }
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Vérifiez votre adresse e-mail et votre mot de passe.";
      toast.error("Erreur de connexion", { description: msg });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleVerifyTwoFa(e: React.FormEvent) {
    e.preventDefault();
    if (!twoFaEmail || twoFaCode.trim().length < 6) return;
    setIsLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>("/api/auth/verify-2fa", {
        method: "POST",
        body: { email: twoFaEmail, code: twoFaCode.trim() },
        skipAuthRedirect: true,
      });
      login(data.token, data.user);
      toast.success("Connexion 2FA réussie");
      navigate("/");
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Code invalide ou expiré.";
      toast.error("Échec de vérification 2FA", { description: msg });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-[100dvh] medical-gradient flex w-full relative overflow-y-auto">
      <div className="absolute top-10 left-10 text-white/10 dark:text-white/5" aria-hidden="true">
        <Stethoscope className="w-[clamp(8rem,15vw,13rem)] h-[clamp(8rem,15vw,13rem)] -rotate-12" />
      </div>
      <div className="absolute bottom-20 left-1/4 text-white/10 dark:text-white/5" aria-hidden="true">
        <HeartPulse className="w-[clamp(12rem,25vw,20rem)] h-[clamp(12rem,25vw,20rem)] rotate-45" />
      </div>
      <div className="absolute bottom-30 left-1/3 text-white/10 dark:text-white/5" aria-hidden="true">
        <BrainCircuit className="w-[clamp(6rem,12vw,12rem)] h-[clamp(6rem,12vw,12rem)] -rotate-12" />
      </div>
      <div className="absolute bottom-10 left-10 text-white/10 dark:text-white/5 hidden md:block" aria-hidden="true">
        <Microscope className="w-[clamp(10rem,18vw,16rem)] h-[clamp(10rem,18vw,16rem)] rotate-12" />
      </div>

      {/* Left side graphics */}
      <div className="flex-1 hidden md:flex flex-col justify-center items-center p-12 z-10 text-white">
        <div className="text-center max-w-md">
          <div className="w-[clamp(12rem,22vw,20rem)] h-[clamp(12rem,22vw,20rem)] bg-white rounded-full flex items-center justify-center mx-auto mb-5 border border-white/20 overflow-hidden shadow-2xl">
            <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
          </div>
          <p className="text-4xl font-bold mb-10 font-inter tracking-tight drop-shadow-md">Sina Diag</p>
          <p className="text-blue-50 text-xl font-light drop-shadow">
            Système expert d'aide à la décision clinique. Connectez-vous pour accéder à vos dossiers et analyses IA.
          </p>
        </div>
      </div>

      {/* Form Card */}
      <div className="w-full md:w-1/2 p-2 sm:p-4 md:p-6 z-10 flex flex-col min-h-[100dvh]">
        <main className="flex-1 w-full bg-background/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/20 dark:border-slate-800 p-6 sm:p-10 lg:p-12 flex flex-col relative overflow-hidden">
          <div className="max-w-[420px] w-full mx-auto flex-1 flex flex-col justify-center">
            <div className="md:hidden flex flex-col items-center mb-8 text-center">
              <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg overflow-hidden mb-4">
                <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
              </div>
              <p className="text-3xl font-bold text-foreground">Sina Diag</p>
            </div>

            {!twoFaEmail ? (
              <>
                <div className="mb-8 text-center md:text-left">
                  <h1 className="text-4xl font-bold text-foreground mb-2 tracking-tight">Bienvenue</h1>
                  <p className="text-muted-foreground text-lg">Entrez vos identifiants pour continuer.</p>
                </div>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 flex flex-col">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-base">Adresse e-mail</FormLabel>
                          <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
                            <FormControl>
                              <Input
                                type="email"
                                autoComplete="email"
                                autoCapitalize="none"
                                spellCheck={false}
                                placeholder="exemple@hopital.dz"
                                className="pl-10 h-12 text-base rounded-xl bg-white dark:bg-slate-800 text-foreground"
                                {...field}
                              />
                            </FormControl>
                          </div>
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
                            <Link
                              to={`/forgot-password${currentEmail ? `?email=${encodeURIComponent(currentEmail)}` : ""}`}
                              className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
                            >
                              Mot de passe oublié ?
                            </Link>
                          </div>
                          <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
                            <FormControl>
                              <Input
                                type={showPassword ? "text" : "password"}
                                autoComplete="current-password"
                                placeholder="••••••••"
                                className="pl-10 pr-12 h-12 text-base rounded-xl bg-white dark:bg-slate-800 text-foreground"
                                {...field}
                              />
                            </FormControl>
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              aria-pressed={showPassword}
                              aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground transition-colors"
                            >
                              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                            </button>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button
                      type="submit"
                      className="w-full h-12 text-lg rounded-xl font-medium shadow-md transition-all hover:shadow-lg active:scale-[0.98] mt-6"
                      disabled={isLoading}
                    >
                      {isLoading ? "Connexion..." : "Se connecter"}
                    </Button>
                  </form>
                </Form>
              </>
            ) : (
              <div className="animate-fade-in">
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaEmail(null);
                    setTwoFaCode("");
                  }}
                  className="mb-6 text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm font-medium"
                >
                  <ArrowLeft className="w-4 h-4" /> Retour à la connexion
                </button>
                <div className="mb-6">
                  <h1 className="text-3xl font-bold text-foreground mb-2 tracking-tight">Vérification 2FA</h1>
                  <p className="text-muted-foreground text-base">
                    Saisissez le code à 6 chiffres envoyé à <strong>{twoFaEmail}</strong>.
                  </p>
                </div>
                <form onSubmit={handleVerifyTwoFa} className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="twofa-code" className="text-sm font-medium">
                      Code de vérification
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="twofa-code"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={twoFaCode}
                        onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="123456"
                        className="pl-10 h-12 text-center tracking-[0.5em] text-lg font-bold rounded-xl bg-white dark:bg-slate-800 text-foreground"
                        required
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    className="w-full h-12 text-lg rounded-xl font-medium"
                    disabled={isLoading || twoFaCode.length < 6}
                  >
                    {isLoading ? "Vérification..." : "Valider la connexion"}
                  </Button>
                </form>
              </div>
            )}
          </div>

          <div className="mt-auto pt-6 text-center">
            <p className="text-muted-foreground text-sm">
              Vous n'avez pas de compte ?{" "}
              <Link to="/register" className="text-primary font-semibold hover:underline">
                Demander un accès professionnel
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
