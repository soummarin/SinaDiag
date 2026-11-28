import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  User as UserIcon,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Stethoscope,
  HeartPulse,
  Microscope,
  BrainCircuit,
  ArrowLeft,
  KeyRound,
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
  firstName: z.string().min(2, { message: "Le prénom est requis (min 2 caractères)." }),
  lastName: z.string().min(2, { message: "Le nom est requis (min 2 caractères)." }),
  role: z.string().min(2, { message: "La spécialité est requise." }),
  email: z.string().email({ message: "Adresse e-mail valide requise." }),
  password: z.string().min(8, { message: "Le mot de passe doit contenir au moins 8 caractères." }),
});

export default function Register() {
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [code, setCode] = useState("");
  const [countdown, setCountdown] = useState(0);

  const { login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      role: "",
      email: "",
      password: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsLoading(true);
    try {
      await apiFetch<{ message: string }>("/api/auth/register", {
        method: "POST",
        body: {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          email: values.email.trim(),
          password: values.password,
          full_name: `${values.firstName.trim()} ${values.lastName.trim()}`,
          role: values.role.trim(),
        },
        skipAuthRedirect: true,
      });

      toast.success("Code de vérification envoyé sur votre e-mail !");
      setStep(2);
      setCountdown(60);
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Erreur lors de l'inscription.";
      toast.error("Erreur d'inscription", { description: msg });
    } finally {
      setIsLoading(false);
    }
  }

  const handleVerifyRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 6) return;
    setIsLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: User }>("/api/auth/verify-registration", {
        method: "POST",
        body: { email: form.getValues().email.trim(), code: code.trim() },
        skipAuthRedirect: true,
      });
      if (data.token && data.user) {
        login(data.token, data.user);
      }
      toast.success("Compte créé et validé avec succès !");
      navigate("/");
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Code incorrect ou expiré.";
      toast.error("Erreur de vérification", { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendCode = () => {
    if (countdown > 0 || isLoading) return;
    onSubmit(form.getValues());
  };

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

      <div className="flex-1 hidden md:flex flex-col justify-center items-center p-12 z-10 text-white">
        <div className="text-center max-w-md">
          <div className="w-[clamp(12rem,22vw,20rem)] h-[clamp(12rem,22vw,20rem)] bg-white rounded-full flex items-center justify-center mx-auto mb-5 border border-white/20 overflow-hidden shadow-2xl">
            <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
          </div>
          <p className="text-4xl font-bold mb-10 font-inter tracking-tight drop-shadow-md">Sina Diag</p>
          <p className="text-blue-50 text-xl font-light drop-shadow">
            Saisissez vos informations professionnelles pour obtenir l'accès à la plateforme SinaDiag.
          </p>
        </div>
      </div>

      <div className="w-full md:w-1/2 p-2 sm:p-4 md:p-6 z-10 flex flex-col min-h-[100dvh]">
        <main className="flex-1 w-full bg-background/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/20 dark:border-slate-800 p-6 sm:p-10 lg:p-12 flex flex-col relative overflow-hidden">
          <div className="max-w-[460px] w-full mx-auto flex-1 flex flex-col justify-center">
            {step === 1 && (
              <div className="animate-fade-in">
                <div className="md:hidden flex flex-col items-center mb-8 text-center">
                  <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg overflow-hidden mb-4">
                    <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
                  </div>
                  <p className="text-3xl font-bold text-foreground">Sina Diag</p>
                </div>

                <div className="mb-6 text-center md:text-left">
                  <h1 className="text-4xl font-bold text-foreground mb-2 tracking-tight">Inscription</h1>
                  <p className="text-muted-foreground text-lg">Créez votre compte professionnel.</p>
                </div>

                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="firstName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-base">Prénom</FormLabel>
                            <div className="relative">
                              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
                              <FormControl>
                                <Input
                                  autoComplete="given-name"
                                  placeholder="Jean"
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
                        name="lastName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-base">Nom</FormLabel>
                            <div className="relative">
                              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
                              <FormControl>
                                <Input
                                  autoComplete="family-name"
                                  placeholder="Dupont"
                                  className="pl-10 h-12 text-base rounded-xl bg-white dark:bg-slate-800 text-foreground"
                                  {...field}
                                />
                              </FormControl>
                            </div>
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
                          <FormLabel className="text-base">Spécialité</FormLabel>
                          <div className="relative">
                            <Stethoscope className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
                            <FormControl>
                              <Input
                                autoComplete="organization-title"
                                placeholder="Médecin Généraliste, Cardiologue..."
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
                          <FormLabel className="text-base">Mot de passe (8 caractères min.)</FormLabel>
                          <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground pointer-events-none" aria-hidden="true" />
                            <FormControl>
                              <Input
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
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
                      {isLoading ? "Création en cours..." : "Créer le compte"}
                    </Button>
                  </form>
                </Form>

                <div className="mt-6 text-center">
                  <p className="text-muted-foreground text-sm">
                    Vous avez déjà un compte ?{" "}
                    <Link to="/login" className="text-primary font-semibold hover:underline">
                      Se connecter
                    </Link>
                  </p>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="animate-fade-in flex flex-col justify-center w-full">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="self-start mb-6 text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" /> Retour
                </button>
                <div className="mb-8 text-center md:text-left">
                  <h1 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Vérification de l'e-mail</h1>
                  <p className="text-muted-foreground text-lg">
                    Saisissez le code envoyé à <strong>{form.getValues().email}</strong>.
                  </p>
                </div>

                <form onSubmit={handleVerifyRegistration} className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="register-otp" className="text-sm font-medium leading-none">
                      Code à 6 chiffres
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="register-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="123456"
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                        className="pl-10 h-12 text-center tracking-[0.5em] text-lg font-bold rounded-xl bg-white dark:bg-slate-800 text-foreground"
                        maxLength={6}
                        required
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-12 text-lg rounded-xl font-medium shadow-md"
                    disabled={isLoading || code.length < 6}
                  >
                    {isLoading ? "Vérification..." : "Valider l'inscription"}
                  </Button>

                  <div className="text-center mt-4 h-10 flex flex-col items-center justify-center">
                    {countdown > 0 ? (
                      <p className="text-sm text-muted-foreground font-medium animate-pulse">
                        Renvoyer le code dans <span className="text-primary">{countdown}s</span>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendCode}
                        disabled={isLoading}
                        className="text-sm text-primary font-bold hover:underline transition-colors"
                      >
                        Renvoyer le code
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
