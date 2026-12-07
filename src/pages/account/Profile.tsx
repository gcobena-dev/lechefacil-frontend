import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field, FieldGrid } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { User, Bell } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { me as apiMe, updateProfile as apiUpdateProfile } from "@/services/auth";
import { getTenantIdentity, updateTenantIdentity } from "@/services/tenantSettings";
import { useTranslation } from "@/hooks/useTranslation";

export default function Profile() {
  const { toast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("+1 234 567 8900");
  const [address, setAddress] = useState("");
  const [notifications, setNotifications] = useState(true);
  const [farmName, setFarmName] = useState("");

  const { data: meData } = useQuery({ queryKey: ["me"], queryFn: apiMe });
  const { data: tenantIdentity } = useQuery({
    queryKey: ["tenant-identity"],
    queryFn: getTenantIdentity,
  });

  useEffect(() => {
    if (meData) {
      setFirstName(meData.first_name || "");
      setLastName(meData.last_name || "");
    }
  }, [meData]);

  useEffect(() => {
    if (tenantIdentity) {
      setFarmName(tenantIdentity.name || "");
    }
  }, [tenantIdentity]);

  const canEditFarm = ((meData as any)?.active_role ?? "").toUpperCase() === "ADMIN";

  const { mutateAsync: doUpdateProfile, isPending: isProfilePending } = useMutation({
    mutationFn: apiUpdateProfile,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });

  const { mutateAsync: doUpdateTenantIdentity, isPending: isFarmPending } = useMutation({
    mutationFn: updateTenantIdentity,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tenant-identity"] });
      queryClient.invalidateQueries({ queryKey: ["my-tenants"] });
    },
  });

  const isPending = isProfilePending || isFarmPending;

  const emailValue = meData?.email ?? "";
  const displayName = useMemo(() => {
    if (firstName || lastName) {
      return `${firstName} ${lastName}`.trim();
    }
    return emailValue ? emailValue.split("@")[0] : "";
  }, [firstName, lastName, emailValue]);

  const roleLabel = useMemo(() => {
    const r = (meData as any)?.active_role ?? "";
    const map: Record<string, string> = {
      ADMIN: t("common.administrator"),
      admin: t("common.administrator"),
      WORKER: t("common.cowboy"),
      worker: t("common.cowboy"),
      VET: t("common.veterinarian"),
      vet: t("common.veterinarian")
    };
    return map[r] ?? String(r);
  }, [meData, t]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const farmNameChanged =
      canEditFarm &&
      farmName.trim().length > 0 &&
      farmName.trim() !== (tenantIdentity?.name ?? "");
    try {
      await doUpdateProfile({
        first_name: firstName || null,
        last_name: lastName || null,
      });
      if (farmNameChanged) {
        await doUpdateTenantIdentity({ name: farmName.trim() });
      }
      toast({
        title: t("common.profileUpdated"),
        description: t("common.profileUpdatedDescription"),
      });
    } catch {
      toast({
        title: t("common.error"),
        description: t("common.updateError"),
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-3">
        {/* Personal Information */}
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              {t("common.personalInformation")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <FieldGrid>
                <Field label={t("auth.firstName")} htmlFor="firstName">
                  <Input
                    id="firstName"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder={t("auth.firstNamePlaceholder")}
                  />
                </Field>

                <Field label={t("auth.lastName")} htmlFor="lastName">
                  <Input
                    id="lastName"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder={t("auth.lastNamePlaceholder")}
                  />
                </Field>
              </FieldGrid>

              <FieldGrid>
                <Field label={t("common.email")} htmlFor="email">
                  <Input
                    id="email"
                    type="email"
                    value={emailValue}
                    disabled
                  />
                </Field>

                <Field label={t("common.role")} htmlFor="role">
                  <Input id="role" value={roleLabel} disabled />
                </Field>
              </FieldGrid>

              <FieldGrid>
                <Field label={t("common.phone")} htmlFor="phone">
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>

                <Field label={t("common.farmName")} htmlFor="farmName">
                  <Input
                    id="farmName"
                    value={farmName}
                    onChange={(e) => setFarmName(e.target.value)}
                    disabled={!canEditFarm}
                  />
                </Field>
              </FieldGrid>

              <Field label={t("common.address")} htmlFor="address">
                <Textarea
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  rows={3}
                />
              </Field>

              <div className="flex justify-end pt-2">
                <Button type="submit" className="w-full sm:w-auto" disabled={isPending}>
                  {isPending ? t("common.loading") : t("common.saveChanges")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Notifications */}
        <div className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bell className="h-5 w-5" />
                {t("common.notifications")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>{t("common.pushNotifications")}</Label>
                  <p className="text-sm text-muted-foreground">
                    {t("common.receiveAlerts")}
                  </p>
                </div>
                <Switch
                  checked={notifications}
                  onCheckedChange={(checked) => setNotifications(checked)}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
