import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { PasswordInput } from "@/components/common/PasswordInput";
import { Field, FieldGrid } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { signin as apiSignin } from "@/services/auth";

export default function SignIn() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const { mutateAsync: doSignin, isPending } = useMutation({
    mutationFn: (vars: { email: string; password: string; first_name?: string; last_name?: string }) => apiSignin(vars),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      toast({ title: t("common.error"), description: t("auth.passwordMismatch"), variant: "destructive" });
      return;
    }
    try {
      await doSignin({
        email: formData.email,
        password: formData.password,
        first_name: formData.firstName || undefined,
        last_name: formData.lastName || undefined,
      });
      toast({ title: t("auth.accountCreated"), description: t("auth.accountCreatedDescription") });
      navigate("/login");
    } catch (err: any) {
      console.error(err);
      const msg = err?.details?.message || t("auth.accountCreationError");
      toast({ title: t("common.error"), description: msg, variant: "destructive" });
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <AuthLayout title={t("auth.registerTitle")} description={t("auth.registerDescription")}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <FieldGrid>
              <Field label={t("auth.firstName")} htmlFor="firstName">
                <Input
                  id="firstName"
                  type="text"
                  value={formData.firstName}
                  onChange={(e) => handleInputChange("firstName", e.target.value)}
                  placeholder={t("auth.firstNamePlaceholder")}
                />
              </Field>
              <Field label={t("auth.lastName")} htmlFor="lastName">
                <Input
                  id="lastName"
                  type="text"
                  value={formData.lastName}
                  onChange={(e) => handleInputChange("lastName", e.target.value)}
                  placeholder={t("auth.lastNamePlaceholder")}
                />
              </Field>
            </FieldGrid>
            <Field label={t("auth.emailLabel")} htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                placeholder={t("auth.emailPlaceholder")}
                required
              />
            </Field>

            <Field label={t("auth.passwordLabel")} htmlFor="password">
              <PasswordInput
                id="password"
                autoComplete="new-password"
                value={formData.password}
                onChange={(e) => handleInputChange("password", e.target.value)}
                placeholder={t("auth.passwordPlaceholder")}
                required
              />
            </Field>

            <Field label={t("auth.confirmPasswordLabel")} htmlFor="confirmPassword">
              <PasswordInput
                id="confirmPassword"
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={(e) => handleInputChange("confirmPassword", e.target.value)}
                placeholder={t("auth.passwordPlaceholder")}
                required
              />
            </Field>

            <Button type="submit" className="w-full" disabled={isPending}>
              {t("auth.registerButton")}
            </Button>

            <div className="text-center">
              <Button type="button" variant="link" size="sm" onClick={() => navigate("/login")}>
                {t("auth.hasAccount")}
              </Button>
            </div>
          </form>
    </AuthLayout>
  );
}
