
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import Index from "./pages/Index";
import Patients from "./pages/Patients";
import Examens from "./pages/Examens";
import Ordonnances from "./pages/Ordonnances";
import RendezVous from "./pages/RendezVous";
import Statistiques from "./pages/Statistiques";
import Comptes from "./pages/Comptes";
import NotFound from "./pages/NotFound";
import Consultation from "./pages/Consultation";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import ForgotPassword from "./pages/ForgotPassword";
import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Outlet } from "react-router-dom";

const queryClient = new QueryClient();

const DashboardLayout = () => (
  <ProtectedRoute>
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <main className="flex-1 p-6 bg-slate-50 dark:bg-slate-800/50 dark:bg-slate-900 transition-colors duration-200">
          <Outlet />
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
          <Toaster />
          <Sonner />
          <BrowserRouter>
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
                <Route path="/profile" element={<Profile />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
