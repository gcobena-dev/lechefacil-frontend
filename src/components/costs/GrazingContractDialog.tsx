import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import {
  createGrazingContract,
  updateGrazingContract,
  type GrazingContract,
  type GrazingContractPayload,
  type GrazingKind,
} from "@/services/grazing";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { normalizeDecimalInput, parseDecimal } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";

const DURATIONS = [12, 24, 36] as const;
const CUSTOM = "custom";

/** The last day of a period of `months` that starts on `start` (YYYY-MM-DD). */
function periodEnd(start: string, months: number): string {
  const [y, m, d] = start.split("-").map(Number);
  const end = new Date(Date.UTC(y, m - 1 + months, d - 1));
  return end.toISOString().slice(0, 10);
}

function matchingDuration(start: string, end: string | null): string {
  if (!end) return String(DURATIONS[1]);
  const hit = DURATIONS.find((n) => periodEnd(start, n) === end);
  return hit ? String(hit) : CUSTOM;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Contract to edit; null to add a new one. */
  contract: GrazingContract | null;
}

/** Add or edit a potreraje: per animal per month, or a plot leased for a period. */
export default function GrazingContractDialog({ open, onOpenChange, contract }: Props) {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const qc = useQueryClient();
  const today = getTodayLocalDateString();
  // Mounted only while open, so the fields start from the contract
  const [kind, setKind] = useState<GrazingKind>(contract?.kind ?? "PER_HEAD");
  const [name, setName] = useState(contract?.name ?? "");
  const [start, setStart] = useState(contract?.start_date ?? today);
  const [end, setEnd] = useState(contract?.end_date ?? "");
  const [duration, setDuration] = useState(
    contract?.kind === "LEASE" ? matchingDuration(contract.start_date, contract.end_date) : String(DURATIONS[1])
  );
  const [rate, setRate] = useState(contract?.rate_per_head ? String(Number(contract.rate_per_head)) : "");
  const [total, setTotal] = useState(contract?.total_amount ? String(Number(contract.total_amount)) : "");
  const [notes, setNotes] = useState(contract?.notes ?? "");

  const isLease = kind === "LEASE";
  const leaseEnd = isLease && duration !== CUSTOM ? periodEnd(start, Number(duration)) : end;
  const money = parseDecimal(isLease ? total : rate);
  const moneyInvalid = !Number.isFinite(money) || money <= 0;
  const endInvalid = !!leaseEnd && !!start && leaseEnd < start;
  const invalid = !name.trim() || !start || moneyInvalid || endInvalid || (isLease && !leaseEnd);
  const leaseMonths = isLease && duration !== CUSTOM ? Number(duration) : null;

  const mutation = useMutation({
    mutationFn: (body: GrazingContractPayload) => {
      if (!contract) return createGrazingContract(body);
      const { kind: _kind, ...rest } = body;
      return updateGrazingContract(contract.id, rest);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["grazing"] });
      qc.invalidateQueries({ queryKey: ["reports", "margin"] });
      toast.success(contract ? t("costs.grazing.updated") : t("costs.grazing.created"));
      onOpenChange(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("costs.grazing.saveError"))),
  });

  const save = () => {
    if (invalid) return;
    mutation.mutate({
      kind,
      name: name.trim(),
      start_date: start,
      end_date: (isLease ? leaseEnd : end) || null,
      rate_per_head: isLease ? null : money,
      total_amount: isLease ? money : null,
      notes: notes.trim() || null,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{contract ? t("costs.grazing.editTitle") : t("costs.grazing.newTitle")}</DialogTitle>
          <DialogDescription>{t("costs.grazing.dialogDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {/* The kind is fixed once created: animals belong to per-head contracts only */}
          <RadioGroup
            value={kind}
            onValueChange={(v) => setKind(v as GrazingKind)}
            className="grid gap-2 sm:grid-cols-2"
            disabled={!!contract}
          >
            {(["PER_HEAD", "LEASE"] as GrazingKind[]).map((k) => (
              <Label
                key={k}
                htmlFor={`grazing-kind-${k}`}
                className="flex min-h-11 cursor-pointer items-start gap-2 rounded-control border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 has-[:disabled]:cursor-default has-[:disabled]:opacity-70"
              >
                <RadioGroupItem id={`grazing-kind-${k}`} value={k} className="mt-0.5" />
                <span className="flex flex-col gap-0.5">
                  <span className="font-medium">{t(`costs.grazing.kind.${k}`)}</span>
                  <span className="text-xs text-muted-foreground">{t(`costs.grazing.kindHint.${k}`)}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>

          <Field label={t("costs.grazing.name")} htmlFor="grazing-name">
            <Input
              id="grazing-name"
              maxLength={120}
              placeholder={t("costs.grazing.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>

          {isLease ? (
            <>
              <FieldGrid>
                <Field label={t("costs.grazing.start")} htmlFor="grazing-start">
                  <DateInput id="grazing-start" value={start} onChange={(e) => setStart(e.target.value)} />
                </Field>
                <Field label={t("costs.grazing.duration")} htmlFor="grazing-duration">
                  <Select value={duration} onValueChange={setDuration}>
                    <SelectTrigger id="grazing-duration">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DURATIONS.map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {t("costs.grazing.durationMonths", { count: n })}
                        </SelectItem>
                      ))}
                      <SelectItem value={CUSTOM}>{t("costs.grazing.durationCustom")}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </FieldGrid>
              {duration === CUSTOM && (
                <Field label={t("costs.grazing.end")} htmlFor="grazing-end">
                  <DateInput
                    id="grazing-end"
                    value={end}
                    min={start}
                    aria-invalid={endInvalid}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </Field>
              )}
              <Field
                label={t("costs.grazing.totalAmount")}
                htmlFor="grazing-total"
                hint={
                  leaseMonths && !moneyInvalid
                    ? t("costs.grazing.monthlyLease", { amount: formatCurrency(money / leaseMonths) })
                    : undefined
                }
              >
                <Input
                  id="grazing-total"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0,00"
                  value={total}
                  aria-invalid={!!total && moneyInvalid}
                  onChange={(e) => setTotal(normalizeDecimalInput(e.target.value))}
                />
              </Field>
            </>
          ) : (
            <>
              <Field label={t("costs.grazing.ratePerHead")} htmlFor="grazing-rate">
                <Input
                  id="grazing-rate"
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="12,00"
                  value={rate}
                  aria-invalid={!!rate && moneyInvalid}
                  onChange={(e) => setRate(normalizeDecimalInput(e.target.value))}
                />
              </Field>
              <FieldGrid>
                <Field label={t("costs.grazing.start")} htmlFor="grazing-start">
                  <DateInput id="grazing-start" value={start} onChange={(e) => setStart(e.target.value)} />
                </Field>
                <Field label={t("costs.grazing.endOptional")} htmlFor="grazing-end" hint={t("costs.grazing.endHint")}>
                  <DateInput
                    id="grazing-end"
                    value={end}
                    min={start}
                    aria-invalid={endInvalid}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </Field>
              </FieldGrid>
            </>
          )}

          <Field label={t("costs.grazing.notes")} htmlFor="grazing-notes">
            <Textarea
              id="grazing-notes"
              rows={2}
              maxLength={1000}
              placeholder={t("costs.grazing.notesPlaceholder")}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={invalid || mutation.isPending}>
            {mutation.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
