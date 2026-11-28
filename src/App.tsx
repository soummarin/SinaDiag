import { Suspense, lazy } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const Index = lazy(() => import("./pages/Index"));
const Patients = lazy(() => import("./pages/Patients"));
const Examens = lazy(() => import("./pages/Examens"));
const Ordonnances = lazy(() => import("./pages/Ordonnances"));
const RendezVous = lazy(() => import("./pages/RendezVous"));
const Statistiques = lazy(() => import("./pages/Statistiques"));
const Comptes = lazy(() => import("./pages/Comptes"));
const Consultation = lazy(() => import("./pages/Consultation"));
const Scanner = lazy(() => import("./pages/Scanner"));
const Profile = lazy(() => import("./pages/Profile"));
const Assistant = lazy(() => import("./pages/Assistant"));
const Login = lazy(() => import("./pages/Login"));
const Register = lazy(() => import("./pages/Register"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center" role="status" aria-label="Chargement de la page">
    <Loader2 className="w-7 h-7 animate-spin text-medical-600" aria-hidden="true" />
  </div>
);

const DashboardLayout = () => (
  <ProtectedRoute>
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1 p-6 bg-slate-50 dark:bg-slate-800/50 dark:bg-slate-900 transition-colors duration-200">
          <Suspense fallback={<RouteFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </SidebarProvider>
  </ProtectedRoute>
);

const App = () => (
  <ThemeProvider defaultTheme="system" storageKey="vite-ui-theme">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                {/* Public Routes */}
                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />

                {/* Protected Dashboard Routes */}
                <Route element={<DashboardLayout />}>
                  <Route path="/" element={<Index />} />
                  <Route path="/patients" element={<Patients />} />
                  <Route path="/examens" element={<Examens />} />
                  <Route path="/ordonnances" element={<Ordonnances />} />
                  <Route path="/rendez-vous" element={<RendezVous />} />
                  <Route path="/statistiques" element={<Statistiques />} />
                  <Route path="/comptes" element={<Comptes />} />
                  <Route path="/consultation" element={<Consultation />} />
                  <Route path="/scanner" element={<Scanner />} />
                  <Route path="/assistant" element={<Assistant />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
