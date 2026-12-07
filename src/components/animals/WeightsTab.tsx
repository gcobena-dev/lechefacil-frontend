import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Pencil, Plus, Scale, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import {
  WEIGHT_METHODS,
  createAnimalWeight,
  deleteAnimalWeight,
  listAnimalWeights,
  updateAnimalWeight,
  type AnimalWeight,
  type WeightMethod,
  type WeightPayload,
} from "@/services/weights";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { formatDateOnly, formatNumber, normalizeDecimalInput, parseDecimal } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

const adg = (v: number | null | undefined) =>
  v == null ? "—" : `${v > 0 ? "+" : ""}${formatNumber(v, 2)}`;

/** Weights of one animal: history, chart and daily gain (all computed by the API). */
export default function WeightsTab({ animalId }: { animalId: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const perms = usePermissions();
  const [dialog, setDialog] = useState<{ weight: AnimalWeight | null } | null>(null);
  const [deleting, setDeleting] = useState<AnimalWeight | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["animal-detail", animalId, "weights"],
    queryFn: () => listAnimalWeights(animalId),
  });
  const items = data?.items ?? [];
  const gain = data?.gain;

  const chartRows = useMemo(
    () => [...items].reverse().map((w) => ({ date: w.date, kg: w.weight_kg })),
    [items]
  );

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["animal-detail", animalId] });
    qc.invalidateQueries({ queryKey: ["dashboard", "today"] });
  };

  const handleDelete = async () => {
    try {
      await deleteAnimalWeight(animalId, deleting!.id);
      refresh();
      toast.success(t("animals.weights.deleted"));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("animals.weights.deleteError")));
      throw err;
    }
  };

  const config: ChartConfig = { kg: { label: t("animals.weights.kg"), color: "hsl(var(--primary))" } };

  return (
    <div className="space-y-4" data-testid="weights-tab">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <Scale className="h-5 w-5" />
          {t("animals.weights.title")}
        </h3>
        {perms.recordWeight && (
          <Button size="sm" onClick={() => setDialog({ weight: null })}>
            <Plus className="mr-1 h-4 w-4" />
            {t("animals.weights.add")}
          </Button>
        )}
      </div>

      {error ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(error, t("animals.weights.loadError"))}</p>
      ) : isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <div className="rounded-md border border-dashed py-10 text-center text-muted-foreground">
          <Scale className="mx-auto mb-3 h-10 w-10 opacity-50" />
          <p className="text-sm">{t("animals.weights.empty")}</p>
        </div>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">{t("animals.weights.last")}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {gain?.last_weight_kg != null ? `${formatNumber(gain.last_weight_kg)} kg` : "—"}
              </dd>
              {gain?.last_weight_date && (
                <dd className="text-xs text-muted-foreground">{formatDateOnly(gain.last_weight_date)}</dd>
              )}
            </div>
            <div className="rounded-lg border p-3" title={t("animals.weights.adgLastHint")}>
              <dt className="text-xs text-muted-foreground">{t("animals.weights.adgLast")}</dt>
              <dd className={cn("text-lg font-semibold tabular-nums", (gain?.adg_last_kg_day ?? 0) < 0 && "text-destructive")}>
                {adg(gain?.adg_last_kg_day)}
                {gain?.adg_last_kg_day != null && <span className="ml-1 text-sm font-normal text-muted-foreground">{t("animals.weights.kgDay")}</span>}
              </dd>
              <dd className="text-xs text-muted-foreground">{t("animals.weights.adgLastHint")}</dd>
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">{t("animals.weights.adgPeriod")}</dt>
              <dd className={cn("text-lg font-semibold tabular-nums", (gain?.adg_period_kg_day ?? 0) < 0 && "text-destructive")}>
                {adg(gain?.adg_period_kg_day)}
                {gain?.adg_period_kg_day != null && <span className="ml-1 text-sm font-normal text-muted-foreground">{t("animals.weights.kgDay")}</span>}
              </dd>
              {gain?.first_weight_date && (
                <dd className="text-xs text-muted-foreground">
                  {t("animals.weights.since", { date: formatDateOnly(gain.first_weight_date) })}
                </dd>
              )}
            </div>
            <div className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">{t("animals.weights.count")}</dt>
              <dd className="text-lg font-semibold tabular-nums">{gain?.count ?? items.length}</dd>
            </div>
          </dl>

          {chartRows.length >= 2 && (
            <ChartContainer config={config} className="h-[180px] sm:h-[220px] w-full aspect-auto">
              <LineChart data={chartRows} margin={{ top: 5, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                  minTickGap={16}
                  tickFormatter={(v: string) => `${v.slice(8, 10)}/${v.slice(5, 7)}`}
                />
                <YAxis tickLine={false} axisLine={false} fontSize={11} width={40} domain={["dataMin - 10", "dataMax + 10"]} />
                <ChartTooltip
                  content={<ChartTooltipContent labelFormatter={(v) => formatDateOnly(String(v))} />}
                />
                <Line dataKey="kg" type="monotone" stroke="var(--color-kg)" strokeWidth={2} dot />
              </LineChart>
            </ChartContainer>
          )}

          <ul className="divide-y rounded-md border">
            {items.map((w, i) => {
              const prev = items[i + 1];
              const diff = prev ? w.weight_kg - prev.weight_kg : null;
              return (
                <li key={w.id} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold tabular-nums">{formatNumber(w.weight_kg)} kg</span>
                      {diff != null && (
                        <span className={cn("text-xs tabular-nums", diff < 0 ? "text-destructive" : "text-success")}>
                          {diff > 0 ? "+" : ""}
                          {formatNumber(diff)} kg
                        </span>
                      )}
                      <Badge variant="outline" className="text-xs">
                        {t(`animals.weights.method.${w.method}`)}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {formatDateOnly(w.date)}
                      {w.notes ? ` · ${w.notes}` : ""}
                    </p>
                  </div>
                  {perms.recordWeight && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={t("common.edit")}
                      onClick={() => setDialog({ weight: w })}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {perms.deleteWeight && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      aria-label={t("common.delete")}
                      onClick={() => setDeleting(w)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      <WeightDialog
        animalId={animalId}
        open={!!dialog}
        weight={dialog?.weight ?? null}
        onOpenChange={(o) => !o && setDialog(null)}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={t("animals.weights.deleteTitle")}
        description={
          deleting
            ? t("animals.weights.deleteDescription", {
                kg: formatNumber(deleting.weight_kg),
                date: formatDateOnly(deleting.date),
              })
            : undefined
        }
        confirmLabel={t("common.delete")}
        onConfirm={handleDelete}
      />
    </div>
  );
}

function WeightDialog({
  animalId,
  open,
  weight,
  onOpenChange,
  onSaved,
}: {
  animalId: string;
  open: boolean;
  weight: AnimalWeight | null;
  onOpenChange: (o: boolean) => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const today = getTodayLocalDateString();
  const [date, setDate] = useState(today);
  const [kg, setKg] = useState("");
  const [method, setMethod] = useState<WeightMethod>("BALANZA");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setDate(weight?.date ?? today);
    setKg(weight ? String(weight.weight_kg) : "");
    setMethod(weight?.method ?? "BALANZA");
    setNotes(weight?.notes ?? "");
  }, [open, weight, today]);

  const parsed = parseDecimal(kg);
  const invalid = !kg.trim() || !Number.isFinite(parsed) || parsed <= 0 || parsed > 2000;

  const mutation = useMutation({
    mutationFn: (body: WeightPayload) =>
      weight ? updateAnimalWeight(animalId, weight.id, body) : createAnimalWeight(animalId, body),
    onSuccess: () => {
      onSaved();
      toast.success(weight ? t("animals.weights.updated") : t("animals.weights.created"));
      onOpenChange(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("animals.weights.saveError"))),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{weight ? t("animals.weights.editTitle") : t("animals.weights.add")}</DialogTitle>
          <DialogDescription>{t("animals.weights.dialogDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="weight-date">{t("animals.weights.date")}</Label>
              <Input id="weight-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="weight-kg">{t("animals.weights.kg")}</Label>
              <Input
                id="weight-kg"
                inputMode="decimal"
                autoComplete="off"
                placeholder="350"
                value={kg}
                aria-invalid={!!kg && invalid}
                onChange={(e) => setKg(normalizeDecimalInput(e.target.value))}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="weight-method">{t("animals.weights.methodLabel")}</Label>
            <Select value={method} onValueChange={(v) => setMethod(v as WeightMethod)}>
              <SelectTrigger id="weight-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEIGHT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    <div className="flex flex-col">
                      <span>{t(`animals.weights.method.${m}`)}</span>
                      <span className="text-xs text-muted-foreground">{t(`animals.weights.methodHint.${m}`)}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="weight-notes">{t("animals.weights.notes")}</Label>
            <Textarea id="weight-notes" rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button
            disabled={invalid || !date || mutation.isPending}
            onClick={() => mutation.mutate({ date, weight_kg: parsed, method, notes: notes.trim() || null })}
          >
            {mutation.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
