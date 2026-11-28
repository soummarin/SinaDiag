import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Mail,
  ArrowLeft,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  Stethoscope,
  HeartPulse,
  Microscope,
  BrainCircuit,
} from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiFetch, ApiError } from "@/lib/api";

export default function ForgotPassword() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Veuillez entrer votre adresse e-mail.");
      return;
    }
    setIsLoading(true);
    try {
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
        skipAuthRedirect: true,
      });
      toast.success(`Code de vérification envoyé à ${email.trim()}`);
      setCountdown(60);
      setStep(2);
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible d'envoyer le code.";
      toast.error("Erreur", { description: msg });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 6) {
      toast.error("Veuillez entrer un code à 6 chiffres.");
      return;
    }
    setIsLoading(true);
    try {
      await apiFetch("/api/auth/verify-code", {
        method: "POST",
        body: { email: email.trim(), code: code.trim() },
        skipAuthRedirect: true,
      });
      toast.success("Code vérifié avec succès.");
      setStep(3);
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Code incorrect ou expiré.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas.");
      return;
    }
    setIsLoading(true);
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: { email: email.trim(), code: code.trim(), newPassword: password },
        skipAuthRedirect: true,
      });
      toast.success("Mot de passe réinitialisé.");
      setStep(4);
    } catch (error) {
      const msg = error instanceof ApiError ? error.message : "Impossible de réinitialiser le mot de passe.";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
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
          <div className="w-[clamp(12rem,22vw,20rem)] h-[clamp(12rem,22vw,20rem)] bg-white rounded-full flex items-center justify-center mx-auto mb-5 border border-white/20 shadow-2xl overflow-hidden">
            <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
          </div>
          <p className="text-4xl font-bold mb-10 font-inter tracking-tight drop-shadow-md">Sina Diag</p>
          <p className="text-blue-50 text-xl font-light drop-shadow">
            Récupérez l'accès à votre compte professionnel en toute sécurité.
          </p>
        </div>
      </div>

      <div className="w-full md:w-1/2 p-2 sm:p-4 md:p-6 z-10 flex flex-col min-h-[100dvh]">
        <main className="flex-1 w-full bg-background/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/20 dark:border-slate-800 p-6 sm:p-10 lg:p-12 flex flex-col relative overflow-hidden">
          {step !== 4 && (
            <Link
              to="/login"
              className="absolute top-8 left-8 text-muted-foreground hover:text-foreground flex items-center text-sm font-medium transition-colors"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Link>
          )}

          <div className="max-w-[420px] w-full mx-auto flex-1 flex flex-col justify-center">
            <div className="md:hidden flex flex-col items-center mb-8 text-center">
              <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-md overflow-hidden mb-4">
                <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
              </div>
              <p className="text-3xl font-bold text-foreground">Sina Diag</p>
            </div>

            {step === 1 && (
              <div className="animate-fade-in">
                <div className="mb-8 text-center md:text-left">
                  <h1 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Mot de passe oublié ?</h1>
                  <p className="text-muted-foreground text-lg">
                    Entrez votre adresse e-mail professionnelle pour recevoir un code de vérification.
                  </p>
                </div>
                <form onSubmit={handleSendCode} className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="forgot-email" className="text-base font-medium">
                      Adresse e-mail
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder="exemple@hopital.dz"
                        className="pl-10 h-12 text-base rounded-xl bg-white dark:bg-slate-800 text-foreground"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-12 text-lg rounded-xl font-medium shadow-md" disabled={isLoading}>
                    {isLoading ? "Envoi en cours..." : "Envoyer le code"}
                  </Button>
                </form>
              </div>
            )}

            {step === 2 && (
              <div className="animate-fade-in">
                <div className="mb-8 text-center md:text-left">
                  <h1 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Code de vérification</h1>
                  <p className="text-muted-foreground text-lg">
                    Nous avons envoyé un code à <strong>{email}</strong>.
                  </p>
                </div>
                <form onSubmit={handleVerifyCode} className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="reset-otp" className="text-base font-medium">
                      Code à 6 chiffres
                    </label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="reset-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="123456"
                        className="pl-10 h-12 text-center tracking-widest text-xl rounded-xl bg-white dark:bg-slate-800 text-foreground"
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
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
                    {isLoading ? "Vérification..." : "Vérifier le code"}
                  </Button>
                  <div className="text-center mt-4 h-10 flex flex-col items-center justify-center">
                    {countdown > 0 ? (
                      <p className="text-sm text-muted-foreground font-medium animate-pulse">
                        Renvoyer le code dans <span className="text-primary">{countdown}s</span>
                      </p>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSendCode}
                        disabled={isLoading}
                        className="text-sm text-primary font-bold hover:underline"
                      >
                        Renvoyer le code
                      </button>
                    )}
                  </div>
                </form>
              </div>
            )}

            {step === 3 && (
              <div className="animate-fade-in">
                <div className="mb-8 text-center md:text-left">
                  <h1 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Nouveau mot de passe</h1>
                  <p className="text-muted-foreground text-lg">Créez un nouveau mot de passe sécurisé (8 caractères min.).</p>
                </div>
                <form onSubmit={handleResetPassword} className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="new-pwd" className="text-base font-medium">
                      Nouveau mot de passe
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="new-pwd"
                        placeholder="••••••••"
                        className="pl-10 pr-12 h-12 text-base rounded-xl bg-white dark:bg-slate-800 text-foreground"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-pressed={showPassword}
                        aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="confirm-pwd" className="text-base font-medium">
                      Confirmer le mot de passe
                    </label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      <Input
                        id="confirm-pwd"
                        placeholder="••••••••"
                        className="pl-10 pr-12 h-12 text-base rounded-xl bg-white dark:bg-slate-800 text-foreground"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        required
                        minLength={8}
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-12 text-lg rounded-xl font-medium shadow-md" disabled={isLoading}>
                    {isLoading ? "Réinitialisation..." : "Enregistrer et se connecter"}
                  </Button>
                </form>
              </div>
            )}

            {step === 4 && (
              <div className="animate-scale-in text-center py-8">
                <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle2 className="w-10 h-10 text-green-600 dark:text-green-400" />
                </div>
                <h1 className="text-3xl font-bold text-foreground mb-3 tracking-tight">Mot de passe modifié !</h1>
                <p className="text-muted-foreground text-lg mb-8">
                  Votre mot de passe a été mis à jour avec succès. Vous pouvez maintenant vous connecter.
                </p>
                <Button onClick={() => navigate("/login")} className="w-full h-12 text-lg rounded-xl font-medium shadow-md">
                  Aller à la page de connexion
                </Button>
              </div>
            )}
          </div>

          <div className="mt-auto pt-6 text-center">
            <p className="text-muted-foreground text-sm">
              <Link to="/login" className="text-primary font-semibold hover:underline">
                Retour à la connexion
              </Link>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
