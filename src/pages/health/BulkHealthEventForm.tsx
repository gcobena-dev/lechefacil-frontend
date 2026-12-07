import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Page, PageHeader } from "@/components/ui/page";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/useTranslation";
import { HEALTH_TYPES, HEALTH_TYPE_KEYS } from "@/components/health/healthTypes";
import { useToast } from "@/hooks/use-toast";
import { fetchAllLiveAnimals } from "@/services/animals";
import { getLots } from "@/services/lots";
import { getHealthProtocol } from "@/services/healthProtocols";
import { createHealthRecordsBulk, type HealthEventType, type BulkHealthRecordPayload } from "@/services/healthRecords";
import { getLocalDateTimeInputValue, toLocalOffsetISO } from "@/utils/dateUtils";
import { getApiErrorMessage } from "@/utils/errors";
import { parseDecimal } from "@/utils/format";
import { invalidateHealthQueries } from "@/lib/queryInvalidation";


type Target = "lot" | "animals";

const intOrNull = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

/**
 * The same health event for a whole lot or for several animals at once
 * (POST /health-records/bulk, all or nothing). With ?protocol=<id> it opens
 * prefilled from the protocol; ?animals=a,b preselects the animals.
 */
export default function BulkHealthEventForm() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const protocolId = params.get("protocol");
  const presetAnimals = useMemo(
    () => (params.get("animals") ?? "").split(",").filter(Boolean),
    [params]
  );

  const [target, setTarget] = useState<Target>(presetAnimals.length ? "animals" : "lot");
  const [lotId, setLotId] = useState("");
  const [selected, setSelected] = useState<string[]>(presetAnimals);
  const [search, setSearch] = useState("");
  const [eventType, setEventType] = useState<HealthEventType>("VACCINATION");
  const [occurredAt, setOccurredAt] = useState(getLocalDateTimeInputValue());
  const [product, setProduct] = useState("");
  const [durationDays, setDurationDays] = useState("");
  const [withdrawalDays, setWithdrawalDays] = useState("");
  const [nextDose, setNextDose] = useState("");
  const [veterinarian, setVeterinarian] = useState("");
  const [cost, setCost] = useState("");
  const [notes, setNotes] = useState("");
  const [triedSubmit, setTriedSubmit] = useState(false);
  const [invalid, setInvalid] = useState<Record<string, string>>({});

  const { data: protocol } = useQuery({
    queryKey: ["health-protocols", "one", protocolId],
    queryFn: () => getHealthProtocol(protocolId!),
    enabled: !!protocolId,
  });
  // Prefill once from the protocol; the user can still change everything.
  const [prefilledFrom, setPrefilledFrom] = useState<string | null>(null);
  if (protocol && prefilledFrom !== protocol.id) {
    setPrefilledFrom(protocol.id);
    setEventType(protocol.event_type);
    setProduct(protocol.product ?? protocol.name);
    setWithdrawalDays(protocol.withdrawal_days != null ? String(protocol.withdrawal_days) : "");
    if (protocol.notes) setNotes(protocol.notes);
    if (!presetAnimals.length && protocol.scope === "LOT" && protocol.lot_id) {
      setTarget("lot");
      setLotId(protocol.lot_id);
    }
  }

  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
    staleTime: 5 * 60 * 1000,
  });
  const { data: animals = [], isLoading: loadingAnimals } = useQuery({
    queryKey: ["animals-list-all", "live"],
    queryFn: fetchAllLiveAnimals,
    staleTime: 5 * 60 * 1000,
  });

  const lotCount = useMemo(() => animals.filter((a) => a.lot_id === lotId).length, [animals, lotId]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return animals;
    return animals.filter((a) => a.tag.toLowerCase().includes(q) || (a.name ?? "").toLowerCase().includes(q));
  }, [animals, search]);
  const byId = useMemo(() => new Map(animals.map((a) => [a.id, a])), [animals]);

  const toggle = (id: string) =>
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allFilteredSelected = filtered.length > 0 && filtered.every((a) => selected.includes(a.id));
  const toggleAllFiltered = () =>
    setSelected((prev) =>
      allFilteredSelected
        ? prev.filter((id) => !filtered.some((a) => a.id === id))
        : Array.from(new Set([...prev, ...filtered.map((a) => a.id)]))
    );

  const needsProduct = eventType === "VACCINATION" || eventType === "TREATMENT";
  const targetError =
    triedSubmit && (target === "lot" ? !lotId : selected.length === 0) ? t("health.bulk.targetRequired") : null;
  const productError = triedSubmit && needsProduct && !product.trim() ? t("health.bulk.productRequired") : null;
  const count = target === "lot" ? lotCount : selected.length;

  const mutation = useMutation({
    mutationFn: (payload: BulkHealthRecordPayload) => createHealthRecordsBulk(payload),
    onSuccess: (res) => {
      void invalidateHealthQueries(queryClient);
      toast({ title: t("health.bulk.saved", { count: res.created }) });
      navigate("/health");
    },
    onError: (e) => {
      const list = (e as { details?: { details?: { invalid_animals?: Array<{ animal_id: string; message: string }> } } })
        ?.details?.details?.invalid_animals;
      if (list?.length) {
        setInvalid(Object.fromEntries(list.map((i) => [i.animal_id, i.message])));
      }
      toast({ variant: "destructive", title: t("health.bulk.saveError"), description: getApiErrorMessage(e, t("health.bulk.saveError")) });
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTriedSubmit(true);
    if (target === "lot" ? !lotId : selected.length === 0) return;
    if (needsProduct && !product.trim()) return;
    setInvalid({});
    const costNum = parseDecimal(cost);
    mutation.mutate({
      event_type: eventType,
      occurred_at: toLocalOffsetISO(new Date(occurredAt)),
      vaccine_name: eventType === "VACCINATION" ? product.trim() : null,
      medication: eventType === "TREATMENT" ? product.trim() : null,
      duration_days: eventType === "TREATMENT" ? intOrNull(durationDays) : null,
      withdrawal_days: intOrNull(withdrawalDays),
      next_dose_date: eventType === "VACCINATION" && nextDose ? nextDose : null,
      veterinarian: veterinarian.trim() || null,
      cost: Number.isFinite(costNum) ? costNum : null,
      notes: notes.trim() || null,
      protocol_id: protocol?.id ?? null,
      ...(target === "lot" ? { lot_id: lotId } : { animal_ids: selected }),
    });
  };

  const invalidIds = Object.keys(invalid);

  return (
    <Page width="narrow">
      <PageHeader
        back
        backLabel={t("health.back")}
        title={t("health.bulk.title")}
        description={protocol ? t("health.bulk.fromProtocol", { name: protocol.name }) : undefined}
      />

      <form onSubmit={submit} className="space-y-4 sm:space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("health.bulk.stepTarget")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <RadioGroup value={target} onValueChange={(v) => setTarget(v as Target)} className="grid grid-cols-2 gap-2">
              {(["lot", "animals"] as Target[]).map((v) => (
                <Label
                  key={v}
                  htmlFor={`target-${v}`}
                  className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5"
                >
                  <RadioGroupItem id={`target-${v}`} value={v} />
                  {v === "lot" ? t("health.bulk.byLot") : t("health.bulk.byAnimals")}
                </Label>
              ))}
            </RadioGroup>

            {target === "lot" ? (
              <Field
                label={t("health.bulk.lot")}
                htmlFor="bulk-lot"
                hint={lotId ? t("health.bulk.lotCount", { count: lotCount }) : undefined}
              >
                <Select value={lotId} onValueChange={setLotId}>
                  <SelectTrigger id="bulk-lot" aria-invalid={!!targetError}>
                    <SelectValue placeholder={t("health.bulk.selectLot")} />
                  </SelectTrigger>
                  <SelectContent>
                    {lots.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={t("health.bulk.searchAnimals")}
                      className="pl-9"
                      aria-label={t("health.bulk.searchAnimals")}
                    />
                  </div>
                  <Button type="button" variant="outline" className="shrink-0" onClick={toggleAllFiltered}>
                    {allFilteredSelected ? t("health.bulk.unselectAll") : t("health.bulk.selectAll")}
                  </Button>
                </div>
                {selected.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selected.map((id) => {
                      const a = byId.get(id);
                      return (
                        <Badge key={id} variant={invalid[id] ? "destructive" : "outline"} className="pr-1">
                          {a ? a.tag : id.slice(0, 6)}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-5 w-5 rounded-full p-0 hover:bg-foreground/10 [&_svg]:size-3"
                            aria-label={t("common.remove")}
                            onClick={() => toggle(id)}
                          >
                            <X />
                          </Button>
                        </Badge>
                      );
                    })}
                  </div>
                )}
                <div className="max-h-72 overflow-y-auto rounded-control border">
                  {loadingAnimals ? (
                    <div className="space-y-2 p-3">
                      <Skeleton className="h-8 w-full" />
                      <Skeleton className="h-8 w-full" />
                    </div>
                  ) : (
                    filtered.map((a) => (
                      <label
                        key={a.id}
                        className="flex min-h-11 cursor-pointer items-center gap-3 border-b px-3 py-2 text-sm last:border-b-0 hover:bg-muted/50"
                      >
                        <Checkbox checked={selected.includes(a.id)} onCheckedChange={() => toggle(a.id)} />
                        <span className="font-medium">{a.tag}</span>
                        <span className="truncate text-muted-foreground">{a.name}</span>
                        {a.lot && <span className="ml-auto shrink-0 text-xs text-muted-foreground">{a.lot}</span>}
                      </label>
                    ))
                  )}
                </div>
              </div>
            )}
            {targetError && <p className="text-sm font-medium text-destructive">{targetError}</p>}
            {invalidIds.length > 0 && (
              <p className="text-sm font-medium text-destructive">
                {t("health.bulk.invalidAnimals", {
                  list: invalidIds.map((id) => `${byId.get(id)?.tag ?? id.slice(0, 6)} (${t(`health.bulk.invalid.${invalid[id]}`, { defaultValue: invalid[id] })})`).join(", "),
                })}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("health.bulk.stepEvent")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <FieldGrid>
              <Field label={t("health.eventType")} htmlFor="bulk-type">
                <Select value={eventType} onValueChange={(v) => setEventType(v as HealthEventType)}>
                  <SelectTrigger id="bulk-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HEALTH_TYPES.map((k) => (
                      <SelectItem key={k} value={k}>
                        {t(HEALTH_TYPE_KEYS[k])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label={t("health.dateAndTime")} htmlFor="bulk-date">
                <Input id="bulk-date" type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} required />
              </Field>
            </FieldGrid>

            {needsProduct && (
              <Field
                label={eventType === "VACCINATION" ? t("health.vaccineName") : t("health.medicationRequired")}
                htmlFor="bulk-product"
                required
                error={productError}
              >
                <Input
                  id="bulk-product"
                  value={product}
                  onChange={(e) => setProduct(e.target.value)}
                  placeholder={eventType === "VACCINATION" ? t("health.vaccineNamePlaceholder") : t("health.medicationPlaceholder")}
                  aria-invalid={!!productError}
                />
              </Field>
            )}

            <div className="grid grid-cols-2 gap-4">
              {eventType === "TREATMENT" && (
                <Field label={t("health.bulk.durationDays")} htmlFor="bulk-duration">
                  <Input id="bulk-duration" inputMode="numeric" value={durationDays} onChange={(e) => setDurationDays(e.target.value.replace(/\D/g, ""))} />
                </Field>
              )}
              {eventType === "VACCINATION" && (
                <Field label={t("health.nextDoseDate")} htmlFor="bulk-next">
                  <DateInput id="bulk-next" value={nextDose} onChange={(e) => setNextDose(e.target.value)} />
                </Field>
              )}
              <Field label={t("health.bulk.withdrawalDays")} htmlFor="bulk-withdrawal">
                <Input id="bulk-withdrawal" inputMode="numeric" value={withdrawalDays} onChange={(e) => setWithdrawalDays(e.target.value.replace(/\D/g, ""))} placeholder="0" />
              </Field>
            </div>

            <FieldGrid>
              <Field label={t("health.veterinarian")} htmlFor="bulk-vet">
                <Input id="bulk-vet" value={veterinarian} onChange={(e) => setVeterinarian(e.target.value)} placeholder={t("health.veterinarianPlaceholder")} />
              </Field>
              <Field label={t("health.bulk.costEach")} htmlFor="bulk-cost">
                <Input id="bulk-cost" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0,00" />
              </Field>
            </FieldGrid>

            <Field label={t("health.notes")} htmlFor="bulk-notes">
              <Textarea id="bulk-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("health.notesPlaceholder")} />
            </Field>
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => navigate(-1)}>
            {t("health.cancel")}
          </Button>
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? t("health.saving") : t("health.bulk.submit", { count })}
          </Button>
        </div>
      </form>
    </Page>
  );
}
