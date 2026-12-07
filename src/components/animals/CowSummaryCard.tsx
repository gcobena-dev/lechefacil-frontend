import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Droplets, HeartPulse, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ReproStatusBadge, UdderStatusBadge } from "@/components/animals/ReproStatusBadge";
import { useTranslation } from "@/hooks/useTranslation";
import { getAnimalSummary } from "@/services/animals";
import { formatDateOnly, formatNumber } from "@/utils/format";
import { getTodayLocalDateString, toDate } from "@/utils/dateUtils";
import { cn } from "@/lib/utils";

function daysFromToday(date: string): number {
  const a = toDate(getTodayLocalDateString());
  const b = toDate(date);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

interface Props {
  animalId: string;
  /** Show "Registrar servicio" (breeding female still in the herd). */
  canBreed: boolean;
  /** Called by "Ver ubre" in the udder alert. */
  onOpenUdder?: () => void;
}

/**
 * The cow card: reproductive status, days in milk, lactation number and the
 * dates that matter next (calving, dry-off, heat), with milk withdrawal and
 * udder alerts. Everything comes from GET /animals/{id}/summary, computed live.
 */
export default function CowSummaryCard({ animalId, canBreed, onOpenUdder }: Props) {
  const { t } = useTranslation();
  const { data: s, isLoading } = useQuery({
    queryKey: ["animal-detail", animalId, "summary"],
    queryFn: () => getAnimalSummary(animalId),
    staleTime: 60 * 1000,
  });

  const relative = (date: string) => {
    const d = daysFromToday(date);
    if (d === 0) return t("animals.card.today");
    return d > 0 ? t("animals.card.inDays", { count: d }) : t("animals.card.daysAgo", { count: -d });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="space-y-3 p-4 sm:p-6">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-16 w-full" />
        </CardContent>
      </Card>
    );
  }
  if (!s) return null;

  const facts: Array<{ label: string; value: string; sub?: string; tone?: string }> = [];
  if (s.last_calving_date) facts.push({ label: t("animals.card.lastCalving"), value: formatDateOnly(s.last_calving_date), sub: relative(s.last_calving_date) });
  if (s.last_service_date) {
    facts.push({
      label: t("animals.card.lastService"),
      value: formatDateOnly(s.last_service_date),
      sub: [
        s.days_since_service != null ? t("animals.card.daysSinceService", { days: s.days_since_service }) : null,
        s.last_service_status ? t(`animals.card.serviceStatus.${s.last_service_status}`) : null,
      ].filter(Boolean).join(" · "),
    });
  }
  if (s.expected_calving_date) {
    const d = daysFromToday(s.expected_calving_date);
    facts.push({
      label: t("animals.card.expectedCalving"),
      value: formatDateOnly(s.expected_calving_date),
      sub: relative(s.expected_calving_date),
      tone: d < 0 ? "text-destructive" : d <= 15 ? "text-warning" : undefined,
    });
  }
  if (s.dry_off_date && s.repro_status !== "SECA") {
    const d = daysFromToday(s.dry_off_date);
    facts.push({
      label: t("animals.card.dryOff"),
      value: formatDateOnly(s.dry_off_date),
      sub: relative(s.dry_off_date),
      tone: d < 0 ? "text-destructive" : d <= 7 ? "text-warning" : undefined,
    });
  }
  if (s.next_heat_date) facts.push({ label: t("animals.card.nextHeat"), value: formatDateOnly(s.next_heat_date), sub: relative(s.next_heat_date) });

  if (s.last_weight != null) {
    facts.push({
      label: t("animals.card.lastWeight"),
      value: `${formatNumber(Number(s.last_weight))} kg`,
      sub: [
        s.last_weight_date ? relative(s.last_weight_date) : null,
        s.adg_last_kg_day != null
          ? t("animals.card.weightGain", {
              adg: `${s.adg_last_kg_day > 0 ? "+" : ""}${formatNumber(s.adg_last_kg_day, 2)}`,
            })
          : null,
      ]
        .filter(Boolean)
        .join(" · "),
    });
  }

  const udderAlert = s.udder_status === "INFECTADA" || s.udder_status === "CRONICA";

  return (
    <Card data-testid="cow-card">
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 p-4 sm:p-6 pb-3 sm:pb-3">
        <div className="min-w-0 space-y-2">
          <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
            <HeartPulse className="h-5 w-5 shrink-0" />
            {t("animals.card.reproStatus")}
          </CardTitle>
          <div className="flex flex-wrap items-center gap-1.5">
            <ReproStatusBadge status={s.repro_status} className="text-sm px-2.5 py-0.5" />
            {s.days_in_milk != null && (
              <Badge variant="secondary" className="text-sm px-2.5 py-0.5" title={t("animals.dimLong")}>
                {t("animals.dimValue", { days: s.days_in_milk })}
              </Badge>
            )}
            {s.lactation_number != null && s.lactation_number > 0 && (
              <Badge variant="outline" className="text-sm px-2.5 py-0.5">
                {t("animals.lactationN", { n: s.lactation_number })}
              </Badge>
            )}
            <UdderStatusBadge status={s.udder_status} className="text-sm px-2.5 py-0.5" />
          </div>
        </div>
        {canBreed && (
          <Button variant="outline" size="sm" asChild className="shrink-0">
            <Link to={`/reproduction/inseminations/new?animal_id=${animalId}`} aria-label={t("animals.repro.registerService")}>
              <Plus className="h-4 w-4 sm:mr-1" />
              <span className="hidden sm:inline">{t("animals.repro.registerService")}</span>
            </Link>
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
        {s.in_milk_withdrawal && (
          <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning/10 p-3 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              {s.withdrawal_until
                ? t("animals.card.withdrawalAlert", { date: formatDateOnly(s.withdrawal_until) })
                : t("health.inWithdrawal")}
            </span>
          </div>
        )}
        {udderAlert && (
          <div
            className={cn(
              "flex items-start gap-2 rounded-md border p-3 text-sm",
              s.udder_status === "CRONICA" ? "border-destructive/30 bg-destructive/10" : "border-warning/30 bg-warning/10"
            )}
          >
            <Droplets className={cn("mt-0.5 h-4 w-4 shrink-0", s.udder_status === "CRONICA" ? "text-destructive" : "text-warning")} />
            <div className="min-w-0 flex-1">
              <p className="font-medium">{t("animals.card.udderAlert", { status: t(`udder.class.${s.udder_status}`).toLowerCase() })}</p>
              {s.last_udder_test_on && (
                <p className="text-xs text-muted-foreground">{t("animals.card.udderAlertHint", { date: formatDateOnly(s.last_udder_test_on) })}</p>
              )}
            </div>
            {onOpenUdder && (
              <Button variant="ghost" size="sm" className="h-7 shrink-0 px-2" onClick={onOpenUdder}>
                {t("animals.card.viewUdder")}
              </Button>
            )}
          </div>
        )}
        {facts.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-6">
            {facts.map((f) => (
              <div key={f.label} className="min-w-0">
                <dt className="text-xs font-medium text-muted-foreground">{f.label}</dt>
                <dd className="font-medium">{f.value}</dd>
                {f.sub && <dd className={cn("text-xs text-muted-foreground", f.tone)}>{f.sub}</dd>}
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
