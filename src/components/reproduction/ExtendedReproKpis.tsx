import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CalendarRange, Eye, Repeat, Target, TrendingUp, UserRound, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useTranslation } from "@/hooks/useTranslation";
import { getExtendedReproductionKPIs, type ConceptionGroup } from "@/services/analysis";
import { formatDateOnly, formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

interface Props {
  dateFrom: string;
  dateTo: string;
}

const GROUP_VISIBLE = 5;

const pct = (v: number | null | undefined) => (v == null ? "—" : `${formatNumber(v, 0)}%`);

/**
 * The herd's reproductive indicators for the selected period
 * (GET /dashboard/reproduction-kpis/extended), each with a plain-words
 * explanation for the farmer, plus conception by sire and by technician.
 */
export default function ExtendedReproKpis({ dateFrom, dateTo }: Props) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({
    queryKey: ["reproduction", "kpis-extended", dateFrom, dateTo],
    queryFn: () => getExtendedReproductionKPIs({ date_from: dateFrom, date_to: dateTo }),
    staleTime: 5 * 60 * 1000,
  });

  return (
    <Card data-testid="repro-extended-kpis">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Target className="h-5 w-5 shrink-0" />
          {t("reproduction.ext.title")}
        </CardTitle>
        <CardDescription>
          {t("reproduction.ext.subtitle", { from: formatDateOnly(dateFrom), to: formatDateOnly(dateTo) })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error ? (
          <p className="text-sm text-destructive">{getApiErrorMessage(error, t("reproduction.ext.loadError"))}</p>
        ) : isLoading || !data ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              <StatCard
                icon={CalendarRange}
                label={t("reproduction.ext.calvingInterval")}
                value={data.calving_interval.avg_days == null ? "—" : formatNumber(data.calving_interval.avg_days, 0)}
                unit={data.calving_interval.avg_days == null ? undefined : t("reproduction.ext.days")}
                hint={t("reproduction.ext.calvingsCount", { count: data.calving_interval.count })}
                info={t("reproduction.ext.calvingIntervalInfo")}
                infoAriaLabel={t("reproduction.kpiInfoAria")}
              />
              <StatCard
                icon={CalendarClock}
                label={t("reproduction.ext.daysOpen")}
                value={data.days_open.avg_days == null ? "—" : formatNumber(data.days_open.avg_days, 0)}
                unit={data.days_open.avg_days == null ? undefined : t("reproduction.ext.days")}
                hint={t("reproduction.ext.conceptionsCount", { count: data.days_open.count })}
                info={t("reproduction.ext.daysOpenInfo")}
                infoAriaLabel={t("reproduction.kpiInfoAria")}
              />
              <StatCard
                icon={Repeat}
                label={t("reproduction.ext.servicesPerConception")}
                value={data.services_per_conception.value == null ? "—" : formatNumber(data.services_per_conception.value, 1)}
                hint={t("reproduction.ext.servicesOf", {
                  services: data.services_per_conception.services,
                  conceptions: data.services_per_conception.conceptions,
                })}
                info={t("reproduction.ext.servicesPerConceptionInfo")}
                infoAriaLabel={t("reproduction.kpiInfoAria")}
              />
              <StatCard
                icon={TrendingUp}
                label={t("reproduction.ext.conceptionRate")}
                value={pct(data.conception_rate_pct)}
                hint={t("reproduction.ext.confirmedOf", {
                  confirmed: data.services_per_conception.conceptions,
                  services: data.services_per_conception.services,
                })}
                info={t("reproduction.ext.conceptionRateInfo")}
                infoAriaLabel={t("reproduction.kpiInfoAria")}
              />
              <StatCard
                icon={Eye}
                label={t("reproduction.ext.heatDetection")}
                value={pct(data.heat_detection_rate.value_pct)}
                hint={t("reproduction.ext.rateHint", {
                  count: data.heat_detection_rate.count,
                  eligible: data.heat_detection_rate.eligible,
                  cycles: data.heat_detection_rate.cycles,
                })}
                info={t("reproduction.ext.heatDetectionInfo", { vwp: data.vwp_days })}
                infoAriaLabel={t("reproduction.kpiInfoAria")}
              />
              <StatCard
                icon={Target}
                label={t("reproduction.ext.pregnancyRate")}
                value={pct(data.pregnancy_rate_21d.value_pct)}
                hint={t("reproduction.ext.pregnantHint", {
                  count: data.pregnancy_rate_21d.count,
                  eligible: data.pregnancy_rate_21d.eligible,
                  cycles: data.pregnancy_rate_21d.cycles,
                })}
                info={t("reproduction.ext.pregnancyRateInfo")}
                infoAriaLabel={t("reproduction.kpiInfoAria")}
              />
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <GroupTable
                icon={Users}
                title={t("reproduction.ext.bySire")}
                firstColumn={t("reproduction.ext.sire")}
                rows={data.conception_by_sire}
              />
              <GroupTable
                icon={UserRound}
                title={t("reproduction.ext.byTechnician")}
                firstColumn={t("reproduction.ext.technician")}
                rows={data.conception_by_technician}
              />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function GroupTable({
  icon: Icon,
  title,
  firstColumn,
  rows,
}: {
  icon: typeof Users;
  title: string;
  firstColumn: string;
  rows: ConceptionGroup[];
}) {
  const { t } = useTranslation();
  // Long lists (many bulls) show the first rows; "Ver todos" opens the rest in a
  // scroll inside the list, so this column does not tower over the other one.
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? rows : rows.slice(0, GROUP_VISIBLE);
  return (
    <div className="space-y-2 min-w-0">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 shrink-0" />
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("reproduction.ext.noServices")}</p>
      ) : (
        // A list, not a table: four columns did not fit at 390 px
        <div className="rounded-lg border">
          <ul className={cn("divide-y", expanded && "max-h-80 overflow-y-auto overscroll-contain")}>
            {shown.map((r) => (
              <li key={r.key ?? "none"} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className={cn("truncate text-sm font-medium", r.key == null && "text-muted-foreground")}>{r.label}</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t("reproduction.ext.groupRow", { confirmed: r.confirmed, services: r.services })}
                  </p>
                </div>
                <div className="flex w-24 shrink-0 items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className="h-full bg-primary" style={{ width: `${Math.min(100, r.rate_pct ?? 0)}%` }} />
                  </div>
                  <span className="w-9 text-right text-sm font-semibold tabular-nums">{pct(r.rate_pct)}</span>
                </div>
              </li>
            ))}
          </ul>
          {rows.length > GROUP_VISIBLE && (
            <div className="border-t px-3 py-1">
              <Button variant="ghost" size="sm" className="w-full" onClick={() => setExpanded((v) => !v)}>
                {expanded ? t("today.showLess") : t("today.showAll", { count: rows.length })}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
