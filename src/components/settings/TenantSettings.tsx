import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Milk } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTranslation } from "@/hooks/useTranslation";
import { getTenantSettings, updateTenantSettings, type TenantSettings as Settings } from "@/services/tenantSettings";
import { listBuyers } from "@/services/buyers";
import { getApiErrorMessage } from "@/utils/errors";
import { normalizeDecimalInput, parseDecimal } from "@/utils/format";

/**
 * What the app proposes when milk is recorded: buyer, units, kilos per liter,
 * currency and the fallback price. Edited in place, like the other cards.
 */
export default function TenantSettings() {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({ queryKey: ["tenant-settings"], queryFn: getTenantSettings });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Milk className="h-5 w-5" />
          {t("settings.farm.title")}
        </CardTitle>
        <CardDescription>{t("settings.farm.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : data ? (
          <SettingsForm key={JSON.stringify(data)} data={data} />
        ) : null}
      </CardContent>
    </Card>
  );
}

const UNITS = ["l", "lb", "kg"] as const;
const UNIT_LABEL: Record<string, string> = { l: "common.liters", lb: "common.pounds", kg: "common.kilograms" };
const CURRENCIES = ["USD", "EUR", "COP", "MXN"];

function SettingsForm({ data }: { data: Settings }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [form, setForm] = useState(data);
  const [density, setDensity] = useState(Number(data.default_density).toFixed(2));
  const [price, setPrice] = useState(Number(data.default_price_per_l).toFixed(2));

  const { data: buyers = [] } = useQuery({ queryKey: ["buyers"], queryFn: () => listBuyers() });

  const d = parseDecimal(density);
  const p = parseDecimal(price);
  const densityInvalid = !Number.isFinite(d) || d < 0.9 || d > 1.2;
  const priceInvalid = !Number.isFinite(p) || p < 0;
  const next: Settings = { ...form, default_density: d, default_price_per_l: p };
  // The API sends the numbers as strings ("1.00"): compare them as numbers
  const same = (a: unknown, b: unknown) =>
    typeof a === "number" || typeof b === "number" ? Number(a) === Number(b) : (a ?? "") === (b ?? "");
  const dirty = (Object.keys(data) as (keyof Settings)[]).some((k) => !same(next[k], data[k]));

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setForm((f) => ({ ...f, [k]: v }));

  const mutation = useMutation({
    mutationFn: () => updateTenantSettings(next),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["tenant-settings"] });
      // useTenantSettings (currency, units, default price) reads this key
      qc.invalidateQueries({ queryKey: ["tenant", "settings"] });
      toast.success(t("common.updateSuccess"));
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("common.updateError"))),
  });

  const unitSelect = (id: string, field: "default_production_input_unit" | "default_delivery_input_unit") => (
    <Select value={form[field]} onValueChange={(v) => set(field, v)}>
      <SelectTrigger id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {UNITS.map((u) => (
          <SelectItem key={u} value={u}>
            {t(UNIT_LABEL[u])}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <FieldGrid>
        <Field label={t("settings.farm.buyer")} htmlFor="default_buyer" hint={t("settings.farm.buyerHint")}>
          <Select
            value={form.default_buyer_id || "none"}
            onValueChange={(v) => set("default_buyer_id", v === "none" ? null : v)}
          >
            <SelectTrigger id="default_buyer">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t("common.none")}</SelectItem>
              {buyers.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("settings.farm.productionUnit")} htmlFor="default_production_unit">
          {unitSelect("default_production_unit", "default_production_input_unit")}
        </Field>
        <Field label={t("settings.farm.deliveryUnit")} htmlFor="default_delivery_unit">
          {unitSelect("default_delivery_unit", "default_delivery_input_unit")}
        </Field>
        <Field
          label={t("settings.farm.density")}
          htmlFor="default_density"
          hint={t("settings.farm.densityHint")}
          error={densityInvalid ? t("settings.farm.densityInvalid") : undefined}
        >
          <Input
            id="default_density"
            inputMode="decimal"
            value={density}
            aria-invalid={densityInvalid}
            onChange={(e) => setDensity(normalizeDecimalInput(e.target.value))}
          />
        </Field>
        <Field label={t("settings.farm.currency")} htmlFor="default_currency">
          <Select value={form.default_currency} onValueChange={(v) => set("default_currency", v)}>
            <SelectTrigger id="default_currency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURRENCIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label={t("settings.farm.price")} htmlFor="default_price_per_l" hint={t("settings.farm.priceHint")}>
          <Input
            id="default_price_per_l"
            inputMode="decimal"
            value={price}
            aria-invalid={priceInvalid}
            onChange={(e) => setPrice(normalizeDecimalInput(e.target.value))}
          />
        </Field>
      </FieldGrid>
      <Button type="submit" disabled={!dirty || densityInvalid || priceInvalid || mutation.isPending}>
        {mutation.isPending ? t("common.saving") : t("common.save")}
      </Button>
    </form>
  );
}
