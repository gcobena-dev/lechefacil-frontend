import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createHealthRecord } from "@/services/healthRecords";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/useTranslation";
import { getApiErrorMessage } from "@/utils/errors";
import { parseDecimal } from "@/utils/format";
import { invalidateHealthQueries } from "@/lib/queryInvalidation";
import { getLocalDateTimeInputValue, toLocalOffsetISO } from "@/utils/dateUtils";

interface ObservationFormProps {
  animalId: string;
  /** Where to go after saving or cancelling (default: the animal's health tab). */
  redirectTo?: string;
}

export default function ObservationForm({ animalId, redirectTo }: ObservationFormProps) {
  const backTo = redirectTo ?? `/animals/${animalId}?tab=health`;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    occurred_at: getLocalDateTimeInputValue(),
    veterinarian: "",
    notes: "",
    cost: "",
  });

  const createMutation = useMutation({
    mutationFn: (payload: any) => createHealthRecord(animalId, payload),
    onSuccess: () => {
      // A health record can move the animal's status (milk withdrawal,
      // treatment), which the events list, the animal list and the dashboard
      // each read from their own cached copy.
      void invalidateHealthQueries(queryClient);
      toast({
        title: t("health.observationRegistered"),
        description: t("health.observationSavedSuccess"),
      });
      navigate(backTo);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: t("health.error"),
        description: getApiErrorMessage(error, t("health.errorSavingObservation")),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    createMutation.mutate({
      event_type: "VET_OBSERVATION",
      occurred_at: toLocalOffsetISO(new Date(formData.occurred_at)),
      veterinarian: formData.veterinarian || undefined,
      notes: formData.notes || undefined,
      cost: Number.isFinite(parseDecimal(formData.cost)) ? parseDecimal(formData.cost) : undefined,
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
        <CardTitle>🩺 {t("health.newObservation")}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="occurred_at">{t("health.dateAndTime")} *</Label>
            <Input
              type="datetime-local"
              id="occurred_at"
              name="occurred_at"
              value={formData.occurred_at}
              onChange={handleChange}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="veterinarian">{t("health.veterinarian")}</Label>
            <Input
              type="text"
              id="veterinarian"
              name="veterinarian"
              placeholder={t("health.veterinarianPlaceholder")}
              value={formData.veterinarian}
              onChange={handleChange}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">{t("health.observations")} *</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder={t("health.observationsPlaceholder")}
              value={formData.notes}
              onChange={handleChange}
              rows={5}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="cost">{t("health.cost")}</Label>
            <Input
              type="text"
              inputMode="decimal"
              id="cost"
              name="cost"
              placeholder="0,00"
              value={formData.cost}
              onChange={handleChange}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-4">
            <Button type="submit" disabled={createMutation.isPending} className="w-full sm:w-auto">
              {createMutation.isPending ? t("health.saving") : t("health.saveObservation")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate(backTo)}
              className="w-full sm:w-auto"
            >
              {t("health.cancel")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
