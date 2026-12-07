import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/useTranslation";

export default function NoAccess() {
  const { t } = useTranslation();
  return (
    <AuthLayout
      title={t('auth.accessRestricted')}
      description={t('auth.noPermissions')}
      media={<ShieldAlert className="h-12 w-12 text-muted-foreground" />}
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
        <Button asChild variant="outline">
          <Link to="/login">{t('auth.login')}</Link>
        </Button>
        <Button asChild>
          <Link to="/dashboard">{t('auth.goToHome')}</Link>
        </Button>
      </div>
    </AuthLayout>
  );
}

