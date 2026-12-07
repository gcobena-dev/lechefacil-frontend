import { normalizeDecimalInput } from "@/utils/format";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getAnimal } from "@/services/animals";
import { deleteHealthRecord, getHealthRecord, updateHealthRecord } from "@/services/healthRecords";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { usePermissions } from "@/hooks/usePermissions";
import { getApiErrorMessage } from "@/utils/errors";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, Trash2 } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";
import { invalidateHealthQueries } from "@/lib/queryInvalidation";
import { getLocalDateTimeInputValue, toLocalOffsetISO } from "@/utils/dateUtils";

export default function EditHealthEvent() {
  const { t } = useTranslation();
  const { id: animalId, healthRecordId } = useParams<{ id: string; healthRecordId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const canDelete = usePermissions().deleteHealth;
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Only ADMIN may delete (backend can_delete_health). A 404 means someone
  // else already removed it: treat it as done.
  const handleDelete = async () => {
    try {
      await deleteHealthRecord(animalId!, healthRecordId!);
    } catch (err) {
      if ((err as { status?: number })?.status !== 404) {
        toast({
          variant: "destructive",
          title: t("health.error"),
          description: getApiErrorMessage(err, t("health.deleteError")),
        });
        throw err;
      }
    }
    void invalidateHealthQueries(queryClient);
    toast({ title: t("health.eventDeleted") });
    navigate(`/animals/${animalId}?tab=health`);
  };

  const { data: animal, isLoading: animalLoading } = useQuery({
    queryKey: ["animal", animalId],
    queryFn: () => getAnimal(animalId!),
    enabled: !!animalId,
  });

  const { data: healthRecord, isLoading: recordLoading } = useQuery({
    queryKey: ["healthRecord", animalId, healthRecordId],
    queryFn: () => getHealthRecord(animalId!, healthRecordId!),
    enabled: !!animalId && !!healthRecordId,
  });

  const [formData, setFormData] = useState<any>({});

  useEffect(() => {
    if (healthRecord) {
      setFormData({
        occurred_at: healthRecord.occurred_at ? getLocalDateTimeInputValue(new Date(healthRecord.occurred_at)) : "",
        veterinarian: healthRecord.veterinarian || "",
        notes: healthRecord.notes || "",
        cost: healthRecord.cost?.toString() || "",
        vaccine_name: healthRecord.vaccine_name || "",
        next_dose_date: healthRecord.next_dose_date || "",
        medication: healthRecord.medication || "",
        duration_days: healthRecord.duration_days?.toString() || "",
        withdrawal_days: healthRecord.withdrawal_days?.toString() || "",
        has_withdrawal: !!healthRecord.withdrawal_days,
        has_next_dose: !!healthRecord.next_dose_date,
      });
    }
  }, [healthRecord]);

  const updateMutation = useMutation({
    mutationFn: (payload: any) => updateHealthRecord(animalId!, healthRecordId!, payload),
    onSuccess: () => {
      // A health record can move the animal's status (milk withdrawal,
      // treatment), which the events list, the animal list and the dashboard
      // each read from their own cached copy.
      void invalidateHealthQueries(queryClient);
      toast({
        title: t("health.healthRecordUpdated"),
        description: t("health.healthRecordUpdateSuccess"),
      });
      navigate(`/animals/${animalId}?tab=health`);
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: t("health.error"),
        description: error.message || t("health.errorUpdatingHealthRecord"),
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const payload: any = {
      occurred_at: toLocalOffsetISO(new Date(formData.occurred_at)),
      veterinarian: formData.veterinarian || undefined,
      notes: formData.notes || undefined,
      cost: formData.cost ? parseFloat(formData.cost) : undefined,
    };

    if (healthRecord?.event_type === "VACCINATION") {
      payload.vaccine_name = formData.vaccine_name;
      payload.next_dose_date = formData.has_next_dose ? formData.next_dose_date : undefined;
    }

    if (healthRecord?.event_type === "TREATMENT") {
      payload.medication = formData.medication;
      payload.duration_days = parseInt(formData.duration_days);
      payload.withdrawal_days = formData.has_withdrawal ? parseInt(formData.withdrawal_days) : undefined;
    }

    updateMutation.mutate(payload);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData((prev: any) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  if (animalLoading || recordLoading) {
    return (
      <Page width="narrow" aria-busy="true" aria-label={t("health.loading")}>
        <Skeleton className="h-9 w-72" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </Page>
    );
  }

  if (!animal) {
    return (
      <Page width="narrow">
        <EmptyState icon={AlertCircle} title={t("health.animalNotFound")} />
      </Page>
    );
  }

  if (!healthRecord) {
    return (
      <Page width="narrow">
        <EmptyState icon={AlertCircle} title={t("health.healthRecordNotFound")} />
      </Page>
    );
  }

  const getEventIcon = (type: string) => {
    const icons = {
      VACCINATION: "💉",
      TREATMENT: "💊",
      VET_OBSERVATION: "🩺",
      EMERGENCY: "🚑",
    };
    return icons[type as keyof typeof icons] || "📋";
  };

  const getEventTitle = (type: string) => {
    const titles = {
      VACCINATION: t("health.editVaccination"),
      TREATMENT: t("health.editTreatment"),
      VET_OBSERVATION: t("health.editObservation"),
      EMERGENCY: t("health.editEmergency"),
    };
    return titles[type as keyof typeof titles] || t("health.editHealthEvent");
  };

  return (
    <Page width="narrow">
      <PageHeader
        back={`/animals/${animalId}?tab=health`}
        backLabel={t("health.back")}
        title={t("health.editHealthEvent")}
        description={`${t("health.animalColon")} ${animal.tag} ${animal.name ? `- ${animal.name}` : ""}`}
      />

      <Card>
        <CardHeader>
          <CardTitle>{getEventIcon(healthRecord.event_type)} {getEventTitle(healthRecord.event_type)}</CardTitle>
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

            {healthRecord.event_type === "VACCINATION" && (
              <>
                <Field label={t("health.vaccineName")} htmlFor="vaccine_name" required>
                  <Input
                    type="text"
                    id="vaccine_name"
                    name="vaccine_name"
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
                      setFormData((prev: any) => ({ ...prev, has_next_dose: !!checked }))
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
              </>
            )}

            {healthRecord.event_type === "TREATMENT" && (
              <>
                <Field label={t("health.medicationRequired")} htmlFor="medication" required>
                  <Input
                    type="text"
                    id="medication"
                    name="medication"
                    value={formData.medication}
                    onChange={handleChange}
                    required
                  />
                </Field>

                <Field label={t("health.treatmentDuration")} htmlFor="duration_days" required>
                  <Input
                    type="number"
                    inputMode="numeric"
                    id="duration_days"
                    name="duration_days"
                    min="1"
                    value={formData.duration_days}
                    onChange={handleChange}
                    required
                  />
                </Field>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="has_withdrawal"
                    checked={formData.has_withdrawal}
                    onCheckedChange={(checked) =>
                      setFormData((prev: any) => ({ ...prev, has_withdrawal: !!checked }))
                    }
                  />
                  <Label htmlFor="has_withdrawal" className="cursor-pointer">
                    {t("health.requiresWithdrawal")}
                  </Label>
                </div>

                {formData.has_withdrawal && (
                  <Field label={t("health.withdrawalDaysAfter")} htmlFor="withdrawal_days" required>
                    <Input
                      type="number"
                      inputMode="numeric"
                      id="withdrawal_days"
                      name="withdrawal_days"
                      min="1"
                      value={formData.withdrawal_days}
                      onChange={handleChange}
                      required={formData.has_withdrawal}
                    />
                  </Field>
                )}
              </>
            )}

            <Field label={t("health.veterinarian")} htmlFor="veterinarian">
              <Input
                type="text"
                id="veterinarian"
                name="veterinarian"
                value={formData.veterinarian}
                onChange={handleChange}
              />
            </Field>

            <Field label={t("health.notes")} htmlFor="notes">
              <Textarea
                id="notes"
                name="notes"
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
                autoComplete="off"
                value={formData.cost}
                onChange={(e) => setFormData((prev: any) => ({ ...prev, cost: normalizeDecimalInput(e.target.value) }))}
              />
            </Field>

            <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row">
              {canDelete && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => setConfirmDelete(true)}
                  className="sm:mr-auto"
                >
                  <Trash2 />
                  {t("common.delete")}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate(`/animals/${animalId}?tab=health`)}
              >
                {t("health.cancel")}
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? t("health.saving") : t("health.saveChanges")}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={t("health.deleteTitle")}
        description={t("health.deleteDescription")}
        onConfirm={handleDelete}
      />
    </Page>
  );
}
