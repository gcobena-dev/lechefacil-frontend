import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { useTranslation } from "@/hooks/useTranslation";
import { useMutation } from "@tanstack/react-query";
import { requestPasswordReset } from "@/services/auth";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [showDialog, setShowDialog] = useState(false);
  const { mutateAsync: doRequest, isPending } = useMutation({
    mutationFn: (vars: { email: string }) => requestPasswordReset(vars),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await doRequest({ email });
    } finally {
      // Always show same confirmation to avoid email enumeration
      setShowDialog(true);
    }
  };

  return (
    <>
    <AuthLayout title={t("auth.forgotPasswordTitle")} description={t("auth.forgotPasswordDescription")}>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label={t("auth.emailLabel")} htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.emailPlaceholder")}
                required
              />
            </Field>
            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? t("auth.sending") : t("auth.sendResetLink")}
            </Button>
            <Button type="button" variant="ghost" className="w-full" onClick={() => navigate("/login")}>{t("auth.backToLogin")}</Button>
          </form>
    </AuthLayout>
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("common.info")}</DialogTitle>
            <DialogDescription>{t("auth.resetRequestedDescription")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => navigate("/login", { replace: true })}>{t("auth.backToLogin")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
