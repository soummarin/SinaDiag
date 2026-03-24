import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ArrowLeft, KeyRound, Lock, Eye, EyeOff, CheckCircle2, Stethoscope, HeartPulse, Microscope, BrainCircuit } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function ForgotPassword() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  // Form states
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const handleSendCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error("Veuillez entrer votre adresse e-mail.");
      return;
    }
    setIsLoading(true);
    // Simulate API call to send access code
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setIsLoading(false);
    toast.success("Code de vérification envoyé à " + email);
    setStep(2);
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < 4) {
      toast.error("Veuillez entrer un code valide.");
      return;
    }
    setIsLoading(true);
    // Simulate API call to verify code
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsLoading(false);
    toast.success("Code vérifié avec succès.");
    setStep(3);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Le mot de passe doit contenir au moins 6 caractères.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Les mots de passe ne correspondent pas.");
      return;
    }
    setIsLoading(true);
    // Simulate API call to reset password
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setIsLoading(false);
    toast.success("Mot de passe réinitialisé.");
    setStep(4);
  };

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
          <div className="w-[clamp(12rem,22vw,20rem)] h-[clamp(12rem,22vw,20rem)] bg-white rounded-full flex items-center justify-center mx-auto mb-5 border border-white/20 shadow-2xl overflow-hidden">
            <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-4xl font-bold mb-20 font-inter tracking-tight drop-shadow-md">Sina Diag</h1>
          <p className="text-blue-50 text-xl font-light drop-shadow">
            Récupérez l'accès à votre compte professionnel en toute sécurité.
          </p>
        </div>
      </div>

      {/* Form Card */}
      <div className="w-full md:w-1/2 p-2 sm:p-4 md:p-6 z-10 flex flex-col min-h-[100dvh]">
        <div className="flex-1 w-full bg-background/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-[2rem] shadow-2xl border border-white/20 dark:border-slate-800 p-6 sm:p-10 lg:p-12 flex flex-col relative overflow-hidden">

          {/* Back button (only shown if not on success step) */}
          {step !== 4 && (
            <Link to="/login" className="absolute top-8 left-8 text-muted-foreground hover:text-foreground flex items-center text-sm font-medium transition-colors">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Retour
            </Link>
          )}

          <div className="max-w-[400px] xl:max-w-[450px] w-full mx-auto flex-1 flex flex-col justify-center">
            {/* Logo Mobile */}
            <div className="md:hidden flex flex-col items-center mb-8 text-center">
              <div className="w-[clamp(4rem,12vw,6rem)] h-[clamp(4rem,12vw,6rem)] bg-white rounded-full flex items-center justify-center shadow-md overflow-hidden mb-4">
                <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
              </div>
              <h1 className="text-3xl font-bold text-foreground">Sina Diag</h1>
            </div>

            {step === 1 && (
              <div className="animate-fade-in">
                <div className="mb-8 text-center md:text-left">
                  <h2 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Mot de passe oublié ?</h2>
                  <p className="text-muted-foreground text-lg">Entrez votre adresse e-mail professionnelle pour recevoir un code de vérification.</p>
                </div>
                <form onSubmit={handleSendCode} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-base font-medium">Adresse e-mail</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                        placeholder="exemple@hopital.dz"
                        className="pl-10 h-12 text-base rounded-xl bg-white text-black placeholder:text-gray-400"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        type="email"
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-12 text-lg rounded-xl font-medium shadow-md transition-all hover:shadow-lg active:scale-[0.98] mt-8" disabled={isLoading}>
                    {isLoading ? "Envoi en cours..." : "Envoyer le code"}
                  </Button>
                </form>
              </div>
            )}

            {step === 2 && (
              <div className="animate-fade-in">
                <div className="mb-8 text-center md:text-left">
                  <h2 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Code de vérification</h2>
                  <p className="text-muted-foreground text-lg">Nous avons envoyé un code de vérification sécurisé à l'adresse <strong>{email}</strong>.</p>
                </div>
                <form onSubmit={handleVerifyCode} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-base font-medium">Code à 6 chiffres</label>
                    <div className="relative">
                      <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                        placeholder="Ex: 123456"
                        className="pl-10 h-12 text-center tracking-widest text-xl rounded-xl bg-white text-black placeholder:text-gray-400 disabled:opacity-50"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        type="text"
                        maxLength={6}
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-12 text-lg rounded-xl font-medium shadow-md transition-all hover:shadow-lg active:scale-[0.98] mt-8" disabled={isLoading || code.length < 4}>
                    {isLoading ? "Vérification..." : "Vérifier le code"}
                  </Button>
                  <div className="text-center mt-4">
                    <button type="button" onClick={handleSendCode} className="text-sm text-primary font-medium hover:underline">
                      Renvoyer le code
                    </button>
                  </div>
                </form>
              </div>
            )}

            {step === 3 && (
              <div className="animate-fade-in">
                <div className="mb-8 text-center md:text-left">
                  <h2 className="text-4xl font-bold text-foreground mb-3 tracking-tight">Nouveau mot de passe</h2>
                  <p className="text-muted-foreground text-lg">Créez un nouveau mot de passe sécurisé pour votre compte.</p>
                </div>
                <form onSubmit={handleResetPassword} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-base font-medium">Nouveau mot de passe</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                        placeholder="••••••••"
                        className="pl-10 pr-10 h-12 text-base rounded-xl bg-white text-black placeholder:text-gray-400"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-base font-medium">Confirmer le mot de passe</label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                      <Input
                        placeholder="••••••••"
                        className="pl-10 pr-10 h-12 text-base rounded-xl bg-white text-black placeholder:text-gray-400"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                  <Button type="submit" className="w-full h-12 text-lg rounded-xl font-medium shadow-md transition-all hover:shadow-lg active:scale-[0.98] mt-8" disabled={isLoading}>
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
                <h2 className="text-3xl font-bold text-foreground mb-3 tracking-tight">Mot de passe modifié !</h2>
                <p className="text-muted-foreground text-lg mb-8">
                  Votre mot de passe a été mis à jour avec succès. Vous pouvez maintenant vous connecter.
                </p>
                <Button
                  onClick={() => navigate("/login")}
                  className="w-full h-12 text-lg rounded-xl font-medium shadow-md transition-all hover:shadow-lg active:scale-[0.98]"
                >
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
        </div>
      </div>
    </div>
  );
}
