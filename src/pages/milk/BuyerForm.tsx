import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createBuyer } from "@/services/buyers";
import { useTranslation } from "@/hooks/useTranslation";

export default function BuyerForm() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    contact: "",
  });

  const { mutateAsync: doCreate, isPending } = useMutation({
    mutationFn: (vars: typeof formData) =>
      createBuyer({ name: vars.name, code: vars.code || undefined, contact: vars.contact || undefined, is_active: true }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast({ title: t('milk.nameRequiredError'), description: t('milk.enterBuyerName'), variant: "destructive" });
      return;
    }
    try {
      await doCreate(formData);
      await queryClient.invalidateQueries({ queryKey: ["buyers"] });
      toast({ title: t('milk.buyerCreated'), description: t('milk.buyerSavedCorrectly') });
      navigate("/settings?tab=prices");
    } catch (err) {
      console.error(err);
      toast({ title: t('common.error'), description: t('milk.couldNotCreateBuyer'), variant: "destructive" });
    }
  };

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <Page width="narrow">
      <PageHeader title={t('milk.newBuyerLabel')} back="/settings?tab=prices" />

      <Card>
        <CardHeader>
          <CardTitle>{t('milk.buyerInformation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label={t('milk.nameRequired')} htmlFor="name">
              <Input id="name" value={formData.name} onChange={(e) => handleInputChange("name", e.target.value)} required />
            </Field>

            <FieldGrid>
              <Field label={t('milk.code')} htmlFor="code">
                <Input id="code" value={formData.code} onChange={(e) => handleInputChange("code", e.target.value)} />
              </Field>
              <Field label={t('milk.contactLabel')} htmlFor="contact">
                <Input id="contact" value={formData.contact} onChange={(e) => handleInputChange("contact", e.target.value)} />
              </Field>
            </FieldGrid>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => navigate("/settings?tab=prices")}>
                {t('milk.cancelLabel')}
              </Button>
              <Button type="submit" disabled={isPending}>{t('milk.saveBuyerLabel')}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </Page>
  );
}

