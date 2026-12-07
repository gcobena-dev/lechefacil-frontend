import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, DollarSign, RefreshCw, ShieldAlert, Stethoscope, Users } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { SectionHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { listAllHerdHealthRecords, type HealthEventType, type HerdHealthRecord } from "@/services/healthRecords";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { getLocalDateString } from "@/utils/dateUtils";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { downloadReportXlsx } from "@/services/reports";
import ReportDateRange, { quickRange, type DateRange } from "./ReportDateRange";

const TYPES: { type: HealthEventType; key: string }[] = [
  { type: "VACCINATION", key: "health.vaccination" },
  { type: "TREATMENT", key: "health.treatment" },
  { type: "VET_OBSERVATION", key: "health.vetObservation" },
  { type: "EMERGENCY", key: "health.emergency" },
];

const dayOf = (iso: string) => getLocalDateString(new Date(iso));

/**
 * Health in the period, from the herd-wide GET /health-records (the API's
 * /reports/health is still a placeholder).
 */
export default function HealthReport() {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));

  // The period is filtered by the API; withdrawal is a "today" fact,
  // independent of the chosen range.
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["health-records", "report", range.date_from, range.date_to],
    queryFn: async () => {
      const [inRange, withdrawal] = await Promise.all([
        listAllHerdHealthRecords({ date_from: range.date_from, date_to: range.date_to }),
        listAllHerdHealthRecords({ in_withdrawal: true }),
      ]);
      return { inRange, withdrawal };
    },
  });

  const stats = useMemo(() => {
    const inRange = data?.inRange ?? [];
    const byType = Object.fromEntries(TYPES.map((x) => [x.type, 0])) as Record<HealthEventType, number>;
    let cost = 0;
    const animals = new Set<string>();
    for (const r of inRange) {
      byType[r.event_type] = (byType[r.event_type] ?? 0) + 1;
      cost += Number(r.cost) || 0;
      animals.add(r.animal_id);
    }
    // One row per animal: the record whose withdrawal ends last
    const withdrawals = new Map<string, HerdHealthRecord>();
    for (const r of data?.withdrawal ?? []) {
      const prev = withdrawals.get(r.animal_id);
      if (!prev || (prev.withdrawal_until ?? "") < (r.withdrawal_until ?? "")) withdrawals.set(r.animal_id, r);
    }
    const recent = inRange.slice(0, 10); // the API answers newest first
    return { inRange, byType, cost, animals: animals.size, withdrawals: [...withdrawals.values()], recent };
  }, [data]);

  const label = (r: HerdHealthRecord) =>
    r.animal ? [r.animal.tag, r.animal.name].filter(Boolean).join(" · ") : "-";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <ReportDateRange value={range} onChange={setRange} />
        <ExportExcelButton
          className="self-start"
          onExport={() => downloadReportXlsx("health", { ...range })}
        />
      </div>

      {error ? (
        <div className="flex flex-col gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm sm:flex-row sm:items-center">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
          <span className="flex-1">{getApiErrorMessage(error, t("reports.healthReportError"))}</span>
          <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? "animate-spin" : undefined} />
            {t("common.retry")}
          </Button>
        </div>
      ) : isLoading ? (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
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
            <section className="space-y-3">
              <SectionHeader title={t("reports.eventsByType")} />
              <div className="divide-y rounded-lg border">
                {TYPES.map(({ type, key }) => (
                  <div key={type} className="flex items-center justify-between p-3 text-sm">
                    <span>{t(key)}</span>
                    <span className="font-semibold tabular-nums">{stats.byType[type]}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-3">
              <SectionHeader title={t("reports.withdrawalsNow")} />
              {stats.withdrawals.length === 0 ? (
                <EmptyState size="sm" icon={ShieldAlert} title={t("reports.noWithdrawals")} className="rounded-lg border border-dashed" />
              ) : (
                <div className="divide-y rounded-lg border">
                  {stats.withdrawals.map((r) => (
                    <Link
                      key={r.animal_id}
                      to={`/animals/${r.animal_id}`}
                      className="flex items-center justify-between gap-2 p-3 text-sm hover:bg-muted/50"
                    >
                      <span className="truncate">{label(r)}</span>
                      <span className="shrink-0 text-warning-strong">
                        {t("reports.until", { date: formatDateOnly(r.withdrawal_until) })}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="space-y-3">
            <SectionHeader title={t("reports.latestEvents")} />
            {stats.recent.length === 0 ? (
              <EmptyState size="sm" icon={Stethoscope} title={t("reports.noHealthEventsInRange")} className="rounded-lg border border-dashed" />
            ) : (
              <div className="divide-y rounded-lg border">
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

function Kpi({ icon, label, value }: { icon: typeof Stethoscope; label: string; value: string }) {
  return <StatCard icon={icon} label={label} value={value} />;
}
