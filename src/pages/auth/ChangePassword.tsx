import { AuthLayout } from "@/components/auth/AuthLayout";
import ChangePasswordForm from "@/components/settings/ChangePasswordForm";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";

export default function ChangePassword() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <AuthLayout title={t("auth.changePasswordTitle")}>
      <ChangePasswordForm embedded onSuccess={() => navigate('/dashboard')} />
    </AuthLayout>
  );
}

