import { Link, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="min-h-[70dvh] flex items-center justify-center p-6">
      <div className="text-center space-y-4">
        <h1 className="text-5xl font-bold text-slate-800 dark:text-slate-100">404</h1>
        <p className="text-xl text-slate-600 dark:text-slate-400">Page introuvable</p>
        <Button asChild>
          <Link to="/">Retour au Tableau de Bord</Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
