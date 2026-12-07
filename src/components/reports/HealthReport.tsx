import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, DollarSign, RefreshCw, ShieldAlert, Stethoscope, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { listHerdHealthRecords, type HealthEventType, type HerdHealthRecord } from "@/services/healthRecords";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { getLocalDateString, getTodayLocalDateString } from "@/utils/dateUtils";
import ReportDateRange, { quickRange, type DateRange } from "./ReportDateRange";

const TYPES: { type: HealthEventType; key: string }[] = [
  { type: "VACCINATION", key: "health.vaccination" },
  { type: "TREATMENT", key: "health.treatment" },
  { type: "VET_OBSERVATION", key: "health.vetObservation" },
  { type: "EMERGENCY", key: "health.emergency" },
];

const dayOf = (iso: string) => getLocalDateString(new Date(iso));

/**
 * Health in the period, built from the same herd-wide list the Salud screen
 * uses (the API's /reports/health is still a placeholder).
 */
export default function HealthReport() {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));

  // Same key as the Salud screen, so whichever opens first fills the cache.
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["health-records", "herd"],
    queryFn: () => listHerdHealthRecords(),
  });

  const stats = useMemo(() => {
    const today = getTodayLocalDateString();
    const all = data ?? [];
    const inRange = all.filter((r) => {
      const d = dayOf(r.occurred_at);
      return d >= range.date_from && d <= range.date_to;
    });
    const byType = Object.fromEntries(TYPES.map((x) => [x.type, 0])) as Record<HealthEventType, number>;
    let cost = 0;
    const animals = new Set<string>();
    for (const r of inRange) {
      byType[r.event_type] = (byType[r.event_type] ?? 0) + 1;
      cost += Number(r.cost) || 0;
      animals.add(r.animal_id);
    }
    // Withdrawal is a "today" fact, independent of the chosen range
    const withdrawals = new Map<string, HerdHealthRecord>();
    for (const r of all) {
      if (r.withdrawal_until && r.withdrawal_until >= today) {
        const prev = withdrawals.get(r.animal_id);
        if (!prev || (prev.withdrawal_until ?? "") < r.withdrawal_until) withdrawals.set(r.animal_id, r);
      }
    }
    const recent = [...inRange].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)).slice(0, 10);
    return { inRange, byType, cost, animals: animals.size, withdrawals: [...withdrawals.values()], recent };
  }, [data, range]);

  const label = (r: HerdHealthRecord) =>
    r.animal ? [r.animal.tag, r.animal.name].filter(Boolean).join(" · ") : "-";

  return (
    <div className="space-y-6">
      <ReportDateRange value={range} onChange={setRange} />

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm flex flex-col sm:flex-row sm:items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
          <span className="flex-1">{getApiErrorMessage(error, t("reports.healthReportError"))}</span>
          <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            {t("common.retry")}
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Kpi icon={Stethoscope} label={t("reports.healthEvents")} value={String(stats.inRange.length)} />
            <Kpi icon={Users} label={t("reports.animalsAttended")} value={String(stats.animals)} />
            <Kpi icon={DollarSign} label={t("reports.healthCost")} value={formatCurrency(stats.cost)} />
            <Kpi icon={ShieldAlert} label={t("reports.inWithdrawalToday")} value={String(stats.withdrawals.length)} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="space-y-2">
              <h3 className="font-semibold">{t("reports.eventsByType")}</h3>
              <div className="rounded-md border divide-y">
                {TYPES.map(({ type, key }) => (
                  <div key={type} className="flex items-center justify-between p-3 text-sm">
                    <span>{t(key)}</span>
                    <span className="font-semibold tabular-nums">{stats.byType[type]}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="font-semibold">{t("reports.withdrawalsNow")}</h3>
              {stats.withdrawals.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("reports.noWithdrawals")}</p>
              ) : (
                <div className="rounded-md border divide-y">
                  {stats.withdrawals.map((r) => (
                    <Link
                      key={r.animal_id}
                      to={`/animals/${r.animal_id}`}
                      className="flex items-center justify-between gap-2 p-3 text-sm hover:bg-muted/50"
                    >
                      <span className="truncate">{label(r)}</span>
                      <span className="text-warning shrink-0">
                        {t("reports.until", { date: formatDateOnly(r.withdrawal_until) })}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="space-y-2">
            <h3 className="font-semibold">{t("reports.latestEvents")}</h3>
            {stats.recent.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("reports.noHealthEventsInRange")}</p>
            ) : (
              <div className="rounded-md border divide-y">
                {stats.recent.map((r) => (
                  <Link
                    key={r.id}
                    to={`/animals/${r.animal_id}?tab=health`}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 p-3 text-sm hover:bg-muted/50"
                  >
                    <span className="text-muted-foreground tabular-nums">{formatDateOnly(dayOf(r.occurred_at))}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{label(r)}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {t(TYPES.find((x) => x.type === r.event_type)?.key ?? "health.eventType")}
                        {r.vaccine_name || r.medication ? ` · ${r.vaccine_name || r.medication}` : ""}
                      </span>
                    </span>
                    <span className="tabular-nums">{r.cost ? formatCurrency(Number(r.cost)) : ""}</span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value }: { icon: typeof Stethoscope; label: string; value: string }) {
  return (
    <Card>
      <CardContent className="p-4 space-y-1">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="line-clamp-2">{label}</span>
        </div>
        <p className="text-xl sm:text-2xl font-bold tabular-nums">{value}</p>
      </CardContent>
    </Card>
  );
}
