import { useCallback, useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle, Info, Loader2, Scale, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import SearchableAnimalSelect from "./SearchableAnimalSelect";
import { ShiftBadge } from "./ShiftBadge";
import {
  fetchDeviceRecords,
  importDeviceRecords,
  listScaleDevices,
  type DeviceRecord,
  type ScaleImportItem,
  type ScaleImportMapping,
  type ScaleImportResponse,
} from "@/services/deviceSync";
import { listAnimals } from "@/services/animals";
import { invalidateMilkQueries } from "@/lib/queryInvalidation";
import { convertToLiters } from "@/utils/milk";
import { formatDateMedium, formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";
import { getTodayPlusDaysLocalDateString } from "@/utils/dateUtils";

interface DeviceSyncWizardProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after productions were created/updated on the server. */
  onImported?: (result: ScaleImportResponse) => void;
  density: number;
  /** The day selected in the form: the preview starts filtered to it. */
  date: string;
}

type WizardStep = "loading" | "preview" | "importing" | "result" | "error" | "empty";

interface AnimalBrief {
  id: string;
  tag: string;
  name: string;
}

interface Row extends DeviceRecord {
  deviceId: string;
  deviceName: string;
}

/** Weighings of one animal (or one unknown code) on one day and shift. */
interface Group {
  key: string;
  deviceId: string;
  deviceName: string;
  codigo: string;
  /** Mapping key: the same code on the same scale gets one animal. */
  codeKey: string;
  animal: AnimalBrief | null;
  day: string | null;
  shift: string;
  records: Row[];
  kg: number;
  reason?: string | null;
}

/** Rejected records are listed from this date on when no single date is chosen. */
const REJECTED_FROM = () => getTodayPlusDaysLocalDateString(-30);

const norm = (v?: string | null) => (v ?? "").trim().toLowerCase();
const kgOf = (r: DeviceRecord) => {
  const n = typeof r.peso === "number" ? r.peso : parseFloat(String(r.peso));
  return Number.isFinite(n) ? n : 0;
};
const shiftOf = (r: DeviceRecord) => (r.shift || r.turno || "AM").toUpperCase();
const codeKeyOf = (deviceId: string, codigo: string) => `${deviceId}:${norm(codigo)}`;

async function fetchAllAnimals(): Promise<AnimalBrief[]> {
  const limit = 100;
  const out: AnimalBrief[] = [];
  for (let page = 1; page < 200; page++) {
    const res = await listAnimals({ page, limit });
    const items = res.items ?? [];
    out.push(...items.map((a) => ({ id: a.id, tag: a.tag ?? "", name: a.name ?? "" })));
    const total = res.total ?? out.length;
    if (items.length < limit || out.length >= total) break;
  }
  return out;
}

function sumResults(results: ScaleImportResponse[]): ScaleImportResponse {
  return results.reduce<ScaleImportResponse>(
    (acc, r) => ({
      imported: acc.imported + r.imported,
      rejected: acc.rejected + r.rejected,
      skipped: acc.skipped + r.skipped,
      productions_created: acc.productions_created + r.productions_created,
      productions_updated: acc.productions_updated + r.productions_updated,
      items: [...acc.items, ...r.items],
    }),
    { imported: 0, rejected: 0, skipped: 0, productions_created: 0, productions_updated: 0, items: [] }
  );
}

export default function DeviceSyncWizard({
  open,
  onOpenChange,
  onImported,
  density,
  date,
}: DeviceSyncWizardProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<WizardStep>("loading");
  const [error, setError] = useState<string | null>(null);
  const [onlyDate, setOnlyDate] = useState(true);
  const [pending, setPending] = useState<Row[]>([]);
  const [rejected, setRejected] = useState<Row[]>([]);
  const [animals, setAnimals] = useState<AnimalBrief[]>([]);
  /** codeKey -> animal id chosen by hand. */
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [result, setResult] = useState<ScaleImportResponse | null>(null);

  const load = useCallback(async () => {
    setStep("loading");
    setError(null);
    try {
      const devices = (await listScaleDevices()).filter((d) => d.is_active);
      const fecha = onlyDate ? date : undefined;
      const perDevice = await Promise.all(
        devices.map(async (d) => {
          const [p, r] = await Promise.all([
            fetchDeviceRecords(d.id, "pending", fecha),
            // Rejections pile up forever: with no date, only the last 30 days
            fetchDeviceRecords(d.id, "rejected", fecha, fecha ? undefined : REJECTED_FROM()),
          ]);
          const tag = (x: DeviceRecord): Row => ({ ...x, deviceId: d.id, deviceName: d.name });
          return { pending: p.map(tag), rejected: r.map(tag) };
        })
      );
      const allPending = perDevice.flatMap((x) => x.pending);
      const allRejected = perDevice.flatMap((x) => x.rejected);
      setPending(allPending);
      setRejected(allRejected);
      setMappings({});
      if (allPending.length === 0 && allRejected.length === 0) {
        setStep("empty");
        return;
      }
      setAnimals(await fetchAllAnimals());
      setStep("preview");
    } catch (e) {
      setError(getApiErrorMessage(e, t("devices.syncFetchError")));
      setStep("error");
    }
  }, [date, onlyDate, t]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const tagIndex = useMemo(() => {
    const m = new Map<string, AnimalBrief>();
    for (const a of animals) if (a.tag) m.set(norm(a.tag), a);
    return m;
  }, [animals]);
  const animalById = useMemo(() => new Map(animals.map((a) => [a.id, a])), [animals]);

  const buildGroups = useCallback(
    (rows: Row[], withReason: boolean): Group[] => {
      const groups = new Map<string, Group>();
      for (const r of rows) {
        const codeKey = codeKeyOf(r.deviceId, r.codigo);
        const mapped = mappings[codeKey];
        const animal =
          (mapped && animalById.get(mapped)) ||
          (!withReason && tagIndex.get(norm(r.codigo))) ||
          (withReason && r.matched_animal_id ? animalById.get(r.matched_animal_id) : undefined) ||
          null;
        const day = r.record_date ?? null;
        const shift = shiftOf(r);
        const who = animal && !mapped ? animal.id : `code:${codeKey}`;
        const key = [r.deviceId, who, day, shift, withReason ? r.status_reason ?? "" : ""].join("|");
        const g =
          groups.get(key) ??
          ({
            key,
            deviceId: r.deviceId,
            deviceName: r.deviceName,
            codigo: r.codigo,
            codeKey,
            animal,
            day,
            shift,
            records: [],
            kg: 0,
            reason: withReason ? r.status_reason : undefined,
          } as Group);
        g.records.push(r);
        g.kg += kgOf(r);
        groups.set(key, g);
      }
      return Array.from(groups.values()).sort(
        (a, b) =>
          (a.day ?? "").localeCompare(b.day ?? "") ||
          a.shift.localeCompare(b.shift) ||
          (a.animal?.tag ?? a.codigo).localeCompare(b.animal?.tag ?? b.codigo, undefined, {
            numeric: true,
          })
      );
    },
    [mappings, animalById, tagIndex]
  );

  const pendingGroups = useMemo(() => buildGroups(pending, false), [buildGroups, pending]);
  const rejectedGroups = useMemo(() => buildGroups(rejected, true), [buildGroups, rejected]);

  const unmatchedCount = pendingGroups.filter((g) => !g.animal).length;
  const mappedRejected = rejected.filter((r) => mappings[codeKeyOf(r.deviceId, r.codigo)]);
  const toSend = pending.length + mappedRejected.length;
  const totalKg = pendingGroups.reduce((s, g) => s + g.kg, 0);

  const setMapping = (codeKey: string, animalId: string) =>
    setMappings((prev) => {
      const next = { ...prev };
      if (animalId) next[codeKey] = animalId;
      else delete next[codeKey];
      return next;
    });

  const handleImport = async () => {
    setStep("importing");
    setError(null);
    try {
      const byDevice = new Map<string, { ids: string[]; maps: ScaleImportMapping[] }>();
      const add = (r: Row) => {
        const entry = byDevice.get(r.deviceId) ?? { ids: [], maps: [] };
        entry.ids.push(r.id);
        const animalId = mappings[codeKeyOf(r.deviceId, r.codigo)];
        if (animalId) entry.maps.push({ record_id: r.id, animal_id: animalId });
        byDevice.set(r.deviceId, entry);
      };
      pending.forEach(add);
      mappedRejected.forEach(add);

      const results: ScaleImportResponse[] = [];
      for (const [deviceId, { ids, maps }] of byDevice) {
        results.push(await importDeviceRecords(deviceId, { record_ids: ids, mappings: maps }));
      }
      const total = sumResults(results);
      setResult(total);
      setStep("result");
      if (total.imported > 0 || total.productions_updated > 0) {
        void invalidateMilkQueries(queryClient);
        onImported?.(total);
      }
    } catch (e) {
      setError(getApiErrorMessage(e, t("devices.importError")));
      setStep("preview");
    }
  };

  const liters = (kg: number) => convertToLiters(kg, "KG", density);
  const kgLabel = (kg: number) =>
    `${formatNumber(kg, 2)} kg · ${formatNumber(liters(kg), 2)} L`;

  // A render function, not a component: a component declared here would remount
  // (and close the animal picker) on every render of the wizard.
  const renderGroup = (g: Group, rejectedRow = false) => {
    const mapped = mappings[g.codeKey];
    const needsPicker = rejectedRow || !g.animal || !!mapped;
    return (
      <div
        key={g.key}
        className={cn(
          "space-y-2 rounded-lg border p-2 text-sm",
          !g.animal && !rejectedRow && "border-warning/40 bg-warning/10",
          rejectedRow && "border-destructive/30 bg-destructive/5"
        )}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium">
            {g.animal ? [g.animal.tag, g.animal.name].filter(Boolean).join(" · ") : g.codigo}
          </span>
          {g.animal && norm(g.animal.tag) !== norm(g.codigo) && (
            <span className="text-xs text-muted-foreground">
              {t("devices.importCode", { code: g.codigo })}
            </span>
          )}
          <span className="ml-auto font-medium tabular-nums">{kgLabel(g.kg)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{g.day ? formatDateMedium(g.day) : g.records[0]?.fecha}</span>
          <ShiftBadge shift={g.shift} />
          <span>{t("devices.importWeighings", { count: g.records.length })}</span>
          {!rejectedRow &&
            (mapped ? (
              <Badge variant="info">{t("devices.importAssigned")}</Badge>
            ) : g.animal ? (
              <Badge variant="success">
                {t("devices.importMatched")}
              </Badge>
            ) : (
              <Badge variant="warning">
                {t("devices.importUnmatched")}
              </Badge>
            ))}
        </div>
        {rejectedRow && g.reason && <p className="text-xs text-destructive">{g.reason}</p>}
        {needsPicker && (
          <SearchableAnimalSelect
            value={mapped ?? ""}
            onValueChange={(id) => setMapping(g.codeKey, id)}
            placeholder={t("devices.importPickAnimal", { code: g.codigo })}
          />
        )}
      </div>
    );
  };

  const busy = step === "importing";

  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5" />
            {t("devices.importFromScale")}
          </DialogTitle>
          <DialogDescription>{t("devices.importFromScaleDesc")}</DialogDescription>
        </DialogHeader>

        {step !== "result" && (
          <div className="flex items-center gap-2">
            <Switch
              id="scale-only-date"
              checked={onlyDate}
              onCheckedChange={setOnlyDate}
              disabled={step === "loading" || busy}
            />
            <Label htmlFor="scale-only-date" className="text-sm font-normal">
              {t("devices.importOnlyDate", { date: formatDateMedium(date) })}
            </Label>
          </div>
        )}

        {step === "loading" && (
          <div className="flex items-center justify-center gap-3 py-6">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">{t("devices.syncLoading")}</span>
          </div>
        )}

        {step === "empty" && (
          <Alert className="border-info/20 bg-info/10 text-foreground">
            <Info className="h-4 w-4 text-info-strong" />
            <AlertDescription className="text-info-strong">
              {onlyDate ? t("devices.importEmptyDate") : t("devices.syncEmpty")}
            </AlertDescription>
          </Alert>
        )}

        {step === "error" && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {(step === "preview" || step === "importing") && (
          <div className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {pendingGroups.length > 0 && (
              <section className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-semibold">
                    {t("devices.importPending", { count: pending.length })}
                  </h4>
                  <span className="text-xs text-muted-foreground">
                    {t("milk.total")}: {kgLabel(totalKg)}
                  </span>
                </div>
                {unmatchedCount > 0 && (
                  <p className="text-xs text-warning-strong">
                    {t("devices.importUnmatchedHint", { count: unmatchedCount })}
                  </p>
                )}
                <div className="space-y-2">
                  {pendingGroups.map((g) => renderGroup(g))}
                </div>
              </section>
            )}

            {rejectedGroups.length > 0 && (
              <section className="space-y-2">
                <h4 className="font-semibold">
                  {t("devices.importRejectedTitle", { count: rejected.length })}
                </h4>
                <p className="text-xs text-muted-foreground">{t("devices.importRejectedHint")}</p>
                <div className="space-y-2">
                  {rejectedGroups.map((g) => renderGroup(g, true))}
                </div>
              </section>
            )}
          </div>
        )}

        {step === "result" && result && (
          <div className="space-y-4">
            <Alert className="border-success/20 bg-success/10 text-foreground">
              <CheckCircle className="h-4 w-4 text-success-strong" />
              <AlertDescription>{t("devices.importDone")}</AlertDescription>
            </Alert>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              {(
                [
                  ["imported", result.imported],
                  ["rejected", result.rejected],
                  ["skipped", result.skipped],
                  ["created", result.productions_created],
                  ["updated", result.productions_updated],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-lg border p-2">
                  <div className="text-xl font-semibold tabular-nums">{v}</div>
                  <div className="text-xs text-muted-foreground">{t(`devices.importSummary.${k}`)}</div>
                </div>
              ))}
            </div>
            {result.items.some((i) => i.status === "rejected") && (
              <div className="space-y-1">
                <h4 className="font-semibold text-sm">{t("devices.importRejectedList")}</h4>
                {result.items
                  .filter((i): i is ScaleImportItem => i.status === "rejected")
                  .map((i) => (
                    <div key={i.record_id} className="flex items-start gap-2 rounded-lg border p-2 text-sm">
                      <XCircle className="h-4 w-4 mt-0.5 text-destructive shrink-0" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{i.codigo}</span>
                          {i.date && <span className="text-xs text-muted-foreground">{formatDateMedium(i.date)}</span>}
                          {i.shift && <ShiftBadge shift={i.shift} />}
                        </div>
                        <p className="text-xs text-destructive">{i.reason}</p>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          {step === "result" ? (
            <>
              {result && result.rejected > 0 && (
                <Button variant="outline" onClick={() => void load()}>
                  {t("devices.importFixRejected")}
                </Button>
              )}
              <Button onClick={() => onOpenChange(false)}>{t("common.close")}</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
                {step === "empty" ? t("common.close") : t("common.cancel")}
              </Button>
              {step === "error" && <Button onClick={() => void load()}>{t("common.retry")}</Button>}
              {(step === "preview" || step === "importing") && (
                <Button onClick={handleImport} disabled={busy || toSend === 0}>
                  {busy && <Loader2 className="animate-spin" />}
                  {t("devices.syncImport", { count: toSend })}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
