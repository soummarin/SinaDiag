import {
  Calendar,
  Home,
  Pill,
  Scan,
  Stethoscope,
  TrendingUp,
  Users,
  Settings,
  BrainCircuit,
  MessageSquareText,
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
import { getAssetUrl } from "@/lib/api";

const menuItems = [
  { title: "Tableau de Bord", url: "/", icon: Home },
  { title: "Dossiers Patients", url: "/patients", icon: Users },
  { title: "Examens Médicaux", url: "/examens", icon: Stethoscope },
  { title: "Ordonnances", url: "/ordonnances", icon: Pill },
  { title: "Rendez-vous", url: "/rendez-vous", icon: Calendar },
  { title: "Statistiques", url: "/statistiques", icon: TrendingUp },
  { title: "Consultation IA", url: "/consultation", icon: BrainCircuit },
  { title: "Scanner IA", url: "/scanner", icon: Scan },
  { title: "Assistant IA", url: "/assistant", icon: MessageSquareText },
  { title: "Gestion Comptes", url: "/comptes", icon: Settings },
  { title: "Mon Profil", url: "/profile", icon: UserIcon },
];

export function AppSidebar() {
  const location = useLocation();
  const { logout, user } = useAuth();
  const avatarSrc = getAssetUrl(user?.avatar_url);
  const displayName =
    user?.firstName && user?.lastName
      ? `${user.firstName} ${user.lastName}`
      : user?.full_name || user?.email || "Utilisateur";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "U";

  return (
    <Sidebar className="border-r border-slate-200 dark:border-slate-800 dark:bg-slate-900 transition-colors duration-200">
      <SidebarHeader className="p-6">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-md border border-white/20 dark:border-slate-700 overflow-hidden bg-white shrink-0">
            <img src="/loogo.jpg" alt="SinaDiag" className="w-full h-full object-cover" />
          </div>
          <div>
            <p className="text-xl font-bold text-slate-800 dark:text-slate-100">SinaDiag</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">AI Clinical Decision Support</p>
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
                      <item.icon className="w-5 h-5" aria-hidden="true" />
                      <span className="font-medium">{item.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-4 space-y-3 border-t border-slate-200 dark:border-slate-800">
        {user && (
          <Link
            to="/profile"
            className="flex items-center gap-3 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-medical-600 text-white flex items-center justify-center text-xs font-bold overflow-hidden shrink-0">
              {avatarSrc ? (
                <img src={avatarSrc} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span>{initials}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                {displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.role || "Médecin"}
              </p>
            </div>
          </Link>
        )}

        <div className="flex items-center justify-between px-2">
          <span className="text-sm font-medium text-slate-600 dark:text-slate-400">Thème</span>
          <ModeToggle />
        </div>
        <Button
          variant="outline"
          className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200 dark:border-red-900/40 dark:hover:bg-red-900/20"
          onClick={logout}
        >
          <LogOut className="w-4 h-4 mr-2" aria-hidden="true" />
          Déconnexion
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
