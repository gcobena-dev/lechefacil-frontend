import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { performLogout, getProfile } from "@/services/auth";
import { submitAccessRequest } from "@/services/accessRequests";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Field, FieldGrid } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";

const RequestAccess = () => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    phoneNumber: "",
    farmName: "",
    farmLocation: "",
    requestedRole: "admin",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();

  const { data: profile } = useQuery({
    queryKey: ["auth-profile"],
    queryFn: getProfile,
    retry: false,
  });

  useEffect(() => {
    if (!profile) return;
    setFormData((prev) => ({
      ...prev,
      fullName:
        prev.fullName ||
        [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim(),
      email: prev.email || profile.email || "",
    }));
  }, [profile]);

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const { mutateAsync: submitAccess, isPending } = useMutation({
    mutationFn: async (data: typeof formData) =>
      submitAccessRequest({
        full_name: data.fullName,
        email: data.email,
        phone_number: data.phoneNumber || null,
        farm_name: data.farmName,
        farm_location: data.farmLocation || null,
        requested_role: data.requestedRole,
        message: data.message || null,
      }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await submitAccess(formData);
      toast({
        title: t('auth.requestSent'),
        description: t('auth.requestSentDescription'),
      });
      setFormData({
        fullName: "",
        email: "",
        phoneNumber: "",
        farmName: "",
        farmLocation: "",
        requestedRole: "",
        message: "",
      });
    } catch (err: any) {
      const description =
        err?.status === 409
          ? err?.details?.message ?? t('auth.requestErrorPendingExists')
          : t('auth.requestError');
      toast({ title: t('common.error'), description, variant: "destructive" });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      width="lg"
      title={t('auth.requestAccessTitle')}
      description={t('auth.requestAccessDescription')}
      media={<img src="/logo.png" alt="" className="h-24 w-auto" />}
    >
            <form onSubmit={handleSubmit} className="space-y-4">
              <FieldGrid>
                <Field label={t('auth.fullName')} htmlFor="fullName" required>
                  <Input
                    id="fullName"
                    type="text"
                    autoComplete="name"
                    value={formData.fullName}
                    onChange={(e) => handleInputChange("fullName", e.target.value)}
                    placeholder={t('auth.fullNamePlaceholder')}
                    required
                  />
                </Field>

                <Field label={t('auth.emailLabel')} htmlFor="email" required>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    placeholder={t('auth.emailPlaceholder')}
                    required
                  />
                </Field>
              </FieldGrid>

              <Field label={t('auth.phoneNumber')} htmlFor="phoneNumber">
                <Input
                  id="phoneNumber"
                  type="tel"
                  autoComplete="tel"
                  value={formData.phoneNumber}
                  onChange={(e) => handleInputChange("phoneNumber", e.target.value)}
                  placeholder={t('auth.phoneNumberPlaceholder')}
                />
              </Field>

              <FieldGrid>
                <Field label={t('auth.farmName')} htmlFor="farmName" required>
                  <Input
                    id="farmName"
                    type="text"
                    value={formData.farmName}
                    onChange={(e) => handleInputChange("farmName", e.target.value)}
                    placeholder={t('auth.farmNamePlaceholder')}
                    required
                  />
                </Field>

                <Field label={t('auth.farmLocation')} htmlFor="farmLocation" required>
                  <Input
                    id="farmLocation"
                    type="text"
                    value={formData.farmLocation}
                    onChange={(e) => handleInputChange("farmLocation", e.target.value)}
                    placeholder={t('auth.farmLocationRequestPlaceholder')}
                    required
                  />
                </Field>
              </FieldGrid>

              <Field label={t('auth.requestedRole')} htmlFor="requestedRole" required>
                <Select
                  value={formData.requestedRole}
                  onValueChange={(value) => handleInputChange("requestedRole", value)}
                  required
                >
                  <SelectTrigger id="requestedRole">
                    <SelectValue placeholder={t('auth.requestedRolePlaceholder')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="worker">{t('auth.worker')}</SelectItem>
                    <SelectItem value="vet">{t('auth.vet')}</SelectItem>
                    <SelectItem value="admin">{t('auth.admin')}</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Field label={t('auth.additionalMessage')} htmlFor="message">
                <Textarea
                  id="message"
                  value={formData.message}
                  onChange={(e) => handleInputChange("message", e.target.value)}
                  placeholder={t('auth.additionalMessagePlaceholder')}
                  rows={4}
                />
              </Field>

              <Button
                type="submit"
                className="w-full"
                disabled={isSubmitting || isPending}>
                {isSubmitting || isPending ? (
                  t('auth.sending')
                ) : (
                  <>
                    <Send />
                    {t('auth.sendRequest')}
                  </>
                )}
              </Button>
            </form>

            <div className="mt-6 flex flex-col items-center gap-1 border-t pt-4 text-center text-sm text-muted-foreground">
              <p>{t('auth.alreadyHaveAccount')}</p>
              <Button
                variant="link"
                size="sm"
                onClick={async () => {
                  await performLogout();
                  navigate("/login");
                }}
              >
                {t('auth.signIn')}
              </Button>
            </div>
    </AuthLayout>
  );
};

export default RequestAccess;
