import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createHealthRecord } from "@/services/healthRecords";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field } from "@/components/ui/field";
import { DateInput } from "@/components/ui/date-input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/useTranslation";
import { getApiErrorMessage } from "@/utils/errors";
import { parseDecimal } from "@/utils/format";
import { invalidateHealthQueries } from "@/lib/queryInvalidation";
import { getLocalDateTimeInputValue, toLocalOffsetISO } from "@/utils/dateUtils";

interface VaccinationFormProps {
  animalId: string;
  /** Where to go after saving or cancelling (default: the animal's health tab). */
  redirectTo?: string;
}

export default function VaccinationForm({ animalId, redirectTo }: VaccinationFormProps) {
  const backTo = redirectTo ?? `/animals/${animalId}?tab=health`;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    occurred_at: getLocalDateTimeInputValue(),
    vaccine_name: "",
    veterinarian: "",
    notes: "",
    cost: "",
    has_next_dose: false,
    next_dose_date: "",
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => createHealthRecord(animalId, payload),
    onSuccess: () => {
      // A health record can move the animal's status (milk withdrawal,
      // treatment), which the events list, the animal list and the dashboard
      // each read from their own cached copy.
      void invalidateHealthQueries(queryClient);
      toast({
        title: t("health.vaccinationRegistered"),
        description: t("health.vaccinationSavedSuccess"),
      });
      navigate(backTo);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: t("health.error"),
        description: getApiErrorMessage(error, t("health.errorSavingVaccination")),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    createMutation.mutate({
      event_type: "VACCINATION",
      occurred_at: toLocalOffsetISO(new Date(formData.occurred_at)),
      vaccine_name: formData.vaccine_name,
      veterinarian: formData.veterinarian || undefined,
      notes: formData.notes || undefined,
      cost: Number.isFinite(parseDecimal(formData.cost)) ? parseDecimal(formData.cost) : undefined,
      next_dose_date: formData.has_next_dose ? formData.next_dose_date : undefined,
    });
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>💉 {t("health.newVaccination")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label={t("health.dateAndTime")} htmlFor="occurred_at" required>
            <Input
              type="datetime-local"
              id="occurred_at"
              name="occurred_at"
              value={formData.occurred_at}
              onChange={handleChange}
              required
            />
          </Field>

          <Field label={t("health.vaccineName")} htmlFor="vaccine_name" required>
            <Input
              type="text"
              id="vaccine_name"
              name="vaccine_name"
              placeholder={t("health.vaccineNamePlaceholder")}
              value={formData.vaccine_name}
              onChange={handleChange}
              required
            />
          </Field>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="has_next_dose"
              checked={formData.has_next_dose}
              onCheckedChange={(checked) =>
                setFormData((prev) => ({
                  ...prev,
                  has_next_dose: !!checked,
                }))
              }
            />
            <Label htmlFor="has_next_dose" className="cursor-pointer">
              {t("health.requiresNextDose")}
            </Label>
          </div>

          {formData.has_next_dose && (
            <Field label={t("health.nextDoseDate")} htmlFor="next_dose_date">
              <DateInput
                id="next_dose_date"
                name="next_dose_date"
                value={formData.next_dose_date}
                onChange={handleChange}
              />
            </Field>
          )}

          <Field label={t("health.veterinarian")} htmlFor="veterinarian">
            <Input
              type="text"
              id="veterinarian"
              name="veterinarian"
              placeholder={t("health.veterinarianPlaceholder")}
              value={formData.veterinarian}
              onChange={handleChange}
            />
          </Field>

          <Field label={t("health.notes")} htmlFor="notes">
            <Textarea
              id="notes"
              name="notes"
              placeholder={t("health.notesPlaceholder")}
              value={formData.notes}
              onChange={handleChange}
              rows={4}
            />
          </Field>

          <Field label={t("health.cost")} htmlFor="cost">
            <Input
              type="text"
              inputMode="decimal"
              id="cost"
              name="cost"
              placeholder="0,00"
              value={formData.cost}
              onChange={handleChange}
            />
          </Field>

          <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => navigate(backTo)}>
              {t("health.cancel")}
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? t("health.saving") : t("health.saveVaccination")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
