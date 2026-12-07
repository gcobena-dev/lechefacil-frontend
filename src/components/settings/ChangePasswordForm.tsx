import { useState } from "react";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/common/PasswordInput";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KeyRound } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { changePassword } from "@/services/auth";

export default function ChangePasswordForm({ onSuccess, embedded = false }: { onSuccess?: () => void; /** Only the form, without its own card (auth screen) */ embedded?: boolean }) {
  const { toast } = useToast();
  const { t } = useTranslation();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { mutateAsync: doChange, isPending } = useMutation({
    mutationFn: () => changePassword({ current_password: currentPassword, new_password: newPassword }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast({ title: t("common.error"), description: t("auth.passwordMismatch"), variant: "destructive" });
      return;
    }
    try {
      await doChange();
      localStorage.removeItem('lf_must_change_password');
      toast({ title: t("auth.passwordUpdated"), description: t("auth.passwordUpdatedDescription") });
      onSuccess?.();
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    } catch (err: any) {
      console.error(err);
      toast({ title: t("common.error"), description: t("auth.passwordUpdateError"), variant: "destructive" });
    }
  };

  const form = (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label={t("auth.currentPasswordLabel")} htmlFor="current">
            <PasswordInput
              id="current"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </Field>
          <Field label={t("auth.newPasswordLabel")} htmlFor="new">
            <PasswordInput
              id="new"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </Field>
          <Field label={t("auth.confirmNewPasswordLabel")} htmlFor="confirm">
            <PasswordInput
              id="confirm"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </Field>
          <div className="flex justify-end pt-2">
            <Button type="submit" disabled={isPending} className={embedded ? "w-full" : "w-full sm:w-auto"}>
              {isPending ? t("common.loading") : t("auth.updatePasswordButton")}
            </Button>
          </div>
        </form>
  );

  if (embedded) return form;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="h-5 w-5" />
          {t("auth.changePasswordTitle")}
        </CardTitle>
      </CardHeader>
      <CardContent>{form}</CardContent>
    </Card>
  );
}
