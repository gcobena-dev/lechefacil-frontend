import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Baby } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { getBreedingSettings, updateBreedingSettings, type BreedingSettings } from "@/services/weights";
import { normalizeDecimalInput, parseDecimal } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";

/**
 * When a heifer is "lista para servir" (Hoy): minimum age and weight
 * (GET/PUT /settings/breeding, ADMIN).
 */
export default function BreedingSettingsCard() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({ queryKey: ["settings", "breeding"], queryFn: getBreedingSettings });

  return (
    <Card data-testid="breeding-settings">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Baby className="h-5 w-5" />
          {t("animals.breedingSettings.title")}
        </CardTitle>
        <CardDescription>{t("animals.breedingSettings.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : data ? (
          <BreedingForm key={`${data.min_breeding_age_months}-${data.min_breeding_weight_kg}`} data={data} />
        ) : null}
      </CardContent>
    </Card>
  );
}

function BreedingForm({ data }: { data: BreedingSettings }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [months, setMonths] = useState(String(data.min_breeding_age_months));
  const [kg, setKg] = useState(String(Number(data.min_breeding_weight_kg)));

  const m = Number(months);
  const w = parseDecimal(kg);
  const monthsInvalid = !Number.isInteger(m) || m < 1 || m > 60;
  const kgInvalid = !Number.isFinite(w) || w <= 0 || w > 2000;
  const dirty =
    !!data && (m !== data.min_breeding_age_months || w !== Number(data.min_breeding_weight_kg));

  const mutation = useMutation({
    mutationFn: () => updateBreedingSettings({ min_breeding_age_months: m, min_breeding_weight_kg: w }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings", "breeding"] });
      qc.invalidateQueries({ queryKey: ["dashboard", "today"] });
      toast.success(t("common.updateSuccess"));
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("common.updateError"))),
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <Field label={t("animals.breedingSettings.minAge")} htmlFor="breeding-months">
          <Input
            id="breeding-months"
            inputMode="numeric"
            value={months}
            aria-invalid={monthsInvalid}
            onChange={(e) => setMonths(e.target.value.replace(/\D/g, ""))}
          />
        </Field>
        <Field label={t("animals.breedingSettings.minWeight")} htmlFor="breeding-kg">
          <Input
            id="breeding-kg"
            inputMode="decimal"
            value={kg}
            aria-invalid={kgInvalid}
            onChange={(e) => setKg(normalizeDecimalInput(e.target.value))}
          />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">{t("animals.breedingSettings.hint")}</p>
      <Button onClick={() => mutation.mutate()} disabled={!dirty || monthsInvalid || kgInvalid || mutation.isPending}>
        {mutation.isPending ? t("common.saving") : t("common.save")}
      </Button>
    </div>
  );
}
