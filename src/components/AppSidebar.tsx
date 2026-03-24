
import {
  Activity,
  Calendar,
  FileText,
  Home,
  Pill,
  Stethoscope,
  TrendingUp,
  Users,
  Settings,
  BrainCircuit,
  User as UserIcon,
  LogOut,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Link, useLocation } from "react-router-dom";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";

const menuItems = [
  {
    title: "Tableau de Bord",
    url: "/",
    icon: Home,
  },
  {
    title: "Dossiers Patients",
    url: "/patients",
    icon: Users,
  },
  {
    title: "Examens Médicaux",
    url: "/examens",
    icon: Stethoscope,
  },
  {
    title: "Ordonnances",
    url: "/ordonnances",
    icon: Pill,
  },
  {
    title: "Rendez-vous",
    url: "/rendez-vous",
    icon: Calendar,
  },
  {
    title: "Statistiques",
    url: "/statistiques",
    icon: TrendingUp,
  },
  {
    title: "Consultation IA",
    url: "/consultation",
    icon: BrainCircuit,
  },
  {
    title: "Gestion Comptes",
    url: "/comptes",
    icon: Settings,
  },
  {
    title: "Mon Profil",
    url: "/profile",
    icon: UserIcon,
  },
];

export function AppSidebar() {
  const location = useLocation();
  const { logout, user } = useAuth();

  return (
    <Sidebar className="border-r border-slate-200 dark:border-slate-700 dark:border-slate-800 dark:bg-slate-900 transition-colors duration-200">
      <SidebarHeader className="p-6">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-md border border-white/20 dark:border-slate-700 overflow-hidden bg-white shrink-0">
            <img src="/loogo.jpg" alt="SinaDiag Logo" className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">SinaDiag</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">AI Clinical Decision Support</p>
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-slate-600 dark:text-slate-400 font-medium">
            Navigation Principale
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton 
                    asChild 
                    isActive={location.pathname === item.url}
                    className="hover:bg-medical-50 dark:hover:bg-slate-800 data-[active=true]:bg-medical-100 dark:data-[active=true]:bg-medical-900/40 data-[active=true]:text-medical-700 dark:data-[active=true]:text-medical-400 transition-colors"
                  >
                    <Link to={item.url} className="flex items-center space-x-3">
                      <item.icon className="w-5 h-5" />
                      <span className="font-medium">{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 space-y-4">
        <div className="flex items-center justify-between px-2">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Thème</span>
          <ModeToggle />
        </div>
        <div className="bg-medical-50 dark:bg-slate-800/50 rounded-lg p-4 border border-medical-100 dark:border-slate-700">
          <div className="flex items-center space-x-2 mb-2">
            <FileText className="w-4 h-4 text-medical-600 dark:text-medical-400" />
            <span className="text-sm font-medium text-medical-700 dark:text-medical-300">Version 3.1.2</span>
          </div>
          <p className="text-xs text-medical-600 dark:text-medical-500 mb-3">
            Système certifié HAS
          </p>
          <Button variant="ghost" size="sm" className="w-full justify-start text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30" onClick={logout}>
            <LogOut className="w-4 h-4 mr-2" />
            Déconnexion
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
