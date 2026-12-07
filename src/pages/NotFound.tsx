import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();
  const { t } = useTranslation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="space-y-4 text-center">
        <h1 className="text-5xl font-bold tracking-tight text-foreground">404</h1>
        <p className="text-lg text-muted-foreground">{t("common.pageNotFoundMessage")}</p>
        <Button asChild>
          <a href="/">{t("common.returnToHome")}</a>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
