import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/common/PasswordInput";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import { useMutation } from "@tanstack/react-query";
import { resetPassword } from "@/services/auth";
import { useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, CheckCircle2 } from "lucide-react";

export default function ResetPassword() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errorDialog, setErrorDialog] = useState<{ open: boolean; message: string }>({ open: false, message: "" });
  const [successDialog, setSuccessDialog] = useState(false);
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { mutateAsync: doReset, isPending } = useMutation({
    mutationFn: (vars: { token: string; new_password: string }) => resetPassword(vars),
  });

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tkn = params.get("token");
    if (tkn) setToken(tkn);
  }, [location.search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) {
      setErrorDialog({ open: true, message: t("auth.passwordMismatch") });
      return;
    }
    try {
      await doReset({ token, new_password: password });
      setSuccessDialog(true);
    } catch (err: any) {
      const errorMsg = t("auth.passwordUpdateError");
      setErrorDialog({ open: true, message: errorMsg });
    }
  };

  const handleSuccessClose = () => {
    setSuccessDialog(false);
    navigate("/login", { replace: true });
  };

  return (
    <>
      <AuthLayout title={t("auth.resetPasswordTitle")} description={t("auth.resetPasswordDescription")}>
            <form onSubmit={handleSubmit} className="space-y-4">
              <Field label={t("auth.newPasswordLabel")} htmlFor="password">
                <PasswordInput id="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </Field>
              <Field label={t("auth.confirmNewPasswordLabel")} htmlFor="confirm">
                <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
              </Field>
              <Button type="submit" className="w-full" disabled={isPending}>
                {isPending ? t("auth.saving") : t("auth.resetPasswordButton")}
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => navigate("/login")}>{t("auth.backToLogin")}</Button>
            </form>
      </AuthLayout>

      {/* Success Dialog */}
      <Dialog open={successDialog} onOpenChange={setSuccessDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex justify-center mb-4">
              <CheckCircle2 className="h-12 w-12 text-success" />
            </div>
            <DialogTitle className="text-center">{t("auth.passwordUpdated")}</DialogTitle>
            <DialogDescription className="text-center">
              {t("auth.passwordUpdatedDescription")}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleSuccessClose}>
              {t("auth.goToLogin")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Error Dialog */}
      <Dialog open={errorDialog.open} onOpenChange={(open) => setErrorDialog({ ...errorDialog, open })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex justify-center mb-4">
              <AlertCircle className="h-12 w-12 text-destructive" />
            </div>
            <DialogTitle className="text-center">{t("common.error")}</DialogTitle>
            <DialogDescription className="text-center">
              {errorDialog.message}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setErrorDialog({ open: false, message: "" })} variant="outline">
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

