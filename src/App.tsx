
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
import { ThemeProvider } from "@/components/theme-provider";

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider defaultTheme="system" storageKey="vite-ui-theme">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <SidebarProvider>
            <div className="min-h-screen flex w-full">
              <AppSidebar />
              <main className="flex-1 p-6 bg-slate-50 dark:bg-slate-800/50 dark:bg-slate-900 transition-colors duration-200">
                <Routes>
                  <Route path="/" element={<Index />} />
                  <Route path="/patients" element={<Patients />} />
                  <Route path="/examens" element={<Examens />} />
                  <Route path="/ordonnances" element={<Ordonnances />} />
                  <Route path="/rendez-vous" element={<RendezVous />} />
                  <Route path="/statistiques" element={<Statistiques />} />
                  <Route path="/comptes" element={<Comptes />} />
                  <Route path="/consultation" element={<Consultation />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
            </div>
          </SidebarProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
