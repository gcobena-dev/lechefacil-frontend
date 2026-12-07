import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import {
  AlertTriangle,
  Baby,
  CalendarClock,
  CheckCircle2,
  CirclePause,
  Droplets,
  Flame,
  HeartPulse,
  Milk,
  Plus,
  RefreshCw,
  Scale,
  Share2,
  ShieldAlert,
  Sprout,
  Syringe,
  TrendingDown,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import TodaySectionCard from "@/components/today/TodaySectionCard";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { downloadXlsx } from "@/services/download";
import HerdMilkTrendChart from "@/components/today/HerdMilkTrendChart";
import { PregnancyCheckDialog } from "@/components/reproduction/PregnancyCheckDialog";
import RegisterEventDialog from "@/components/animals/RegisterEventDialog";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions, type AppRole } from "@/hooks/usePermissions";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { useToast } from "@/hooks/use-toast";
import {
  getDailyKPIs,
  getDailySummary,
  getToday,
  type TodayItem,
  type TodaySection,
  type TodaySectionKey,
  type TodaySeverity,
} from "@/services/dashboard";
import { getAnimal } from "@/services/animals";
import type { EventType } from "@/services/animalEvents";
import { getTodayLocalDateString, getTodayPlusDaysLocalDateString } from "@/utils/dateUtils";
import { APP_LOCALE, formatDateLong, formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";

const SECTION_ICON: Record<TodaySectionKey, LucideIcon> = {
  milking_pending: Milk,
  pregnancy_checks: HeartPulse,
  dry_off: CirclePause,
  calving_soon: Baby,
  heat_expected: Flame,
  withdrawals: ShieldAlert,
  open_too_long: CalendarClock,
  protocols_due: Syringe,
  production_drop: TrendingDown,
  udder: Droplets,
  heifers_ready: Sprout,
  scale_unsynced: Scale,
};

const ALL_SECTIONS = Object.keys(SECTION_ICON) as TodaySectionKey[];

/**
 * What each role works on. Workers milk; vets look after health, udders and
 * reproduction; managers see everything but the scales, which only admins
 * configure. Unknown role: nothing.
 */
const ROLE_SECTIONS: Record<AppRole, TodaySectionKey[]> = {
  ADMIN: ALL_SECTIONS,
  MANAGER: ALL_SECTIONS.filter((k) => k !== "scale_unsynced"),
  WORKER: ["milking_pending", "withdrawals", "heat_expected", "calving_soon", "production_drop"],
  VETERINARIAN: [
    "pregnancy_checks",
    "dry_off",
    "calving_soon",
    "heat_expected",
    "withdrawals",
    "open_too_long",
    "protocols_due",
    "production_drop",
    "udder",
    "heifers_ready",
  ],
};

const SEVERITY_RANK: Record<TodaySeverity, number> = { critical: 0, warning: 1, info: 2 };

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Loads the animal, then opens the event dialog on the given type. */
function AnimalEventLauncher({
  animalId,
  type,
  onClose,
}: {
  animalId: string;
  type: EventType;
  onClose: () => void;
}) {
  const { data: animal } = useQuery({
    queryKey: ["animal", animalId],
    queryFn: () => getAnimal(animalId),
  });
  if (!animal) return null;
  return (
    <RegisterEventDialog
      animalId={animalId}
      isOpen
      onClose={onClose}
      initialType={type}
      animalSex={animal.sex ?? undefined}
      animalStatusCode={animal.status_code}
      animalBreed={animal.breed ?? undefined}
      animalBreedId={animal.breed_id ?? undefined}
      animalBreedVariant={animal.breed_variant ?? undefined}
      animalLotId={animal.lot_id}
    />
  );
}

export default function Today() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const perms = usePermissions();
  const formatCurrency = useFormatCurrency();
  const today = getTodayLocalDateString();
  const yesterday = getTodayPlusDaysLocalDateString(-1);

  const [checkId, setCheckId] = useState<string | null>(null);
  const [eventFor, setEventFor] = useState<{ animalId: string; type: EventType } | null>(null);
  const [sharing, setSharing] = useState(false);

  const todayQuery = useQuery({
    queryKey: ["dashboard", "today", today],
    queryFn: () => getToday(today),
    staleTime: 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
    enabled: perms.isLoaded,
  });
  const kpisToday = useQuery({
    queryKey: ["dashboard", "daily-kpis", today],
    queryFn: () => getDailyKPIs(today),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  const kpisYesterday = useQuery({
    queryKey: ["dashboard", "daily-kpis", yesterday],
    queryFn: () => getDailyKPIs(yesterday),
    staleTime: 30 * 60 * 1000,
  });

  const sections = useMemo(() => {
    if (!perms.role) return [] as TodaySection[];
    const allowed = new Set(ROLE_SECTIONS[perms.role]);
    const order = (k: TodaySectionKey) => ALL_SECTIONS.indexOf(k);
    return (todayQuery.data?.sections ?? [])
      .filter((s) => allowed.has(s.key) && s.count > 0)
      .sort(
        (a, b) =>
          SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || order(a.key) - order(b.key)
      );
  }, [todayQuery.data, perms.role]);

  const pendingTotal = sections.reduce((n, s) => n + s.count, 0);

  const k = kpisToday.data;
  const litersToday = num(k?.total_liters);
  const litersYesterday = num(kpisYesterday.data?.total_liters);
  const discarded = num(k?.discarded_liters);
  const sellable = k?.sellable_liters != null ? num(k.sellable_liters) : litersToday - discarded;
  // With no milk yesterday a percentage means nothing ("+100%"): show "—".
  const noYesterday =
    kpisYesterday.isSuccess && (litersYesterday === 0 || k?.trends?.liters_vs_yesterday === null);
  const trendText = noYesterday ? "—" : String(k?.trends?.liters_vs_yesterday ?? "").trim();
  const trend = trendText.startsWith("+") ? "up" : trendText.startsWith("-") ? "down" : "flat";

  const share = async () => {
    setSharing(true);
    try {
      const { text } = await getDailySummary(today);
      if (Capacitor.isNativePlatform()) {
        await Share.share({ text });
      } else if (typeof navigator.share === "function") {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        toast({ title: t("today.shareCopied"), description: t("today.shareCopiedText") });
      }
    } catch (e) {
      // Closing the share sheet is not an error
      if ((e as { name?: string })?.name !== "AbortError") {
        toast({ variant: "destructive", title: getApiErrorMessage(e, t("today.shareError")) });
      }
    } finally {
      setSharing(false);
    }
  };

  // ---- Row actions --------------------------------------------------------
  const actionButton = (label: string, longLabel: string, props: { to?: string; onClick?: () => void }) =>
    props.to ? (
      <Button asChild variant="outline" size="sm" className="h-8 px-2.5" title={longLabel}>
        <Link to={props.to} aria-label={longLabel}>
          {label}
        </Link>
      </Button>
    ) : (
      <Button variant="outline" size="sm" className="h-8 px-2.5" title={longLabel} aria-label={longLabel} onClick={props.onClick}>
        {label}
      </Button>
    );

  const serviceAction = (item: TodayItem) =>
    item.animal_id &&
    actionButton(t("today.action.service"), t("today.action.serviceLong"), {
      to: `/reproduction/inseminations/new?animal_id=${item.animal_id}`,
    });

  const udderAction = (item: TodayItem) =>
    perms.writeHealth &&
    item.animal_id &&
    actionButton(t("today.action.udderTest"), t("today.action.udderTestLong"), {
      to: `/animals/${item.animal_id}?tab=udder&new=1`,
    });

  const rowAction: Partial<Record<TodaySectionKey, (item: TodayItem) => React.ReactNode>> = {
    pregnancy_checks: (item) =>
      item.insemination_id &&
      actionButton(t("today.action.pregnancyCheck"), t("today.action.pregnancyCheckLong"), {
        onClick: () => setCheckId(item.insemination_id!),
      }),
    dry_off: (item) =>
      perms.registerEvent &&
      item.animal_id &&
      actionButton(t("today.action.dryOff"), t("today.action.dryOffLong"), {
        onClick: () => setEventFor({ animalId: item.animal_id!, type: "DRY_OFF" }),
      }),
    calving_soon: (item) =>
      perms.registerEvent &&
      item.animal_id &&
      actionButton(t("today.action.calving"), t("today.action.calvingLong"), {
        onClick: () => setEventFor({ animalId: item.animal_id!, type: "CALVING" }),
      }),
    heat_expected: serviceAction,
    open_too_long: serviceAction,
    heifers_ready: serviceAction,
    withdrawals: (item) =>
      item.animal_id &&
      actionButton(t("today.action.health"), t("today.action.health"), {
        to: `/animals/${item.animal_id}?tab=health`,
      }),
    protocols_due: (item) => {
      if (!perms.writeHealth || !item.animal_id) return null;
      if (item.protocol_id) {
        return actionButton(t("today.action.applyProtocol"), t("today.action.applyProtocolLong"), {
          to: `/health/bulk?protocol=${item.protocol_id}&animals=${item.animal_id}`,
        });
      }
      return actionButton(t("today.action.applyDose"), t("today.action.applyDose"), {
        to: `/health/new?animal=${item.animal_id}&type=VACCINATION`,
      });
    },
    production_drop: udderAction,
    udder: udderAction,
  };

  const headerActions = (section: TodaySection) => {
    if (section.key === "milking_pending" && perms.recordMilk) {
      const shifts = Array.from(new Set(section.items.map((i) => i.shift).filter(Boolean))) as Array<"AM" | "PM">;
      return shifts.map((s) => (
        <Button key={s} asChild size="sm" className="h-8">
          <Link to={`/milk/collect?shift=${s}`} aria-label={t("today.action.milkingLong", { shift: t(`today.shift.${s}`) })}>
            <Plus className="mr-1 h-3.5 w-3.5" />
            {t("today.action.milking", { shift: t(`today.shift.${s}`) })}
          </Link>
        </Button>
      ));
    }
    if (section.key === "scale_unsynced") {
      return (
        <Button asChild size="sm" variant="outline" className="h-8">
          <Link to="/settings?tab=dispositivos">{t("today.action.devices")}</Link>
        </Button>
      );
    }
    return null;
  };

  const weekday = new Date().toLocaleDateString(APP_LOCALE, { weekday: "long" });

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{t("today.title")}</h1>
          <p className="text-sm sm:text-base text-muted-foreground first-letter:uppercase">
            {weekday}, {formatDateLong(new Date())}
            {pendingTotal > 0 && <> · {t("today.pendingCount", { count: pendingTotal })}</>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {perms.seeSettings && (
            <Button variant="outline" size="sm" className="h-10" onClick={share} disabled={sharing}>
              <Share2 className="h-4 w-4 sm:mr-2" />
              <span className="sr-only sm:not-sr-only">{t("today.share")}</span>
            </Button>
          )}
          <ExportExcelButton
            compact
            className="h-10"
            onExport={() =>
              downloadXlsx("/api/v1/dashboard/today", {
                query: { date: today, format: "xlsx" },
                fallbackName: `hoy_${today}.xlsx`,
              })
            }
          />
          {perms.recordMilk && (
            <Button asChild className="h-10">
              <Link to="/milk/collect">
                <Plus className="mr-1.5 h-4 w-4" />
                {t("today.registerMilking")}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* KPIs of the day */}
      <div className={`grid gap-3 sm:gap-4 grid-cols-2 ${perms.seeSettings ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        {kpisToday.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4 space-y-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-24" />
            </Card>
          ))
        ) : (
          <>
            <StatCard
              label={t("today.kpiLitersToday")}
              value={formatNumber(litersToday)}
              unit="L"
              icon={Milk}
              trend={trendText && trendText !== "0%" ? trend : undefined}
              trendValue={trendText && trendText !== "0%" ? trendText : undefined}
              hint={t("today.kpiLitersYesterday", { liters: formatNumber(litersYesterday) })}
            />
            <StatCard
              label={t("today.kpiSellable")}
              value={formatNumber(sellable)}
              unit="L"
              icon={discarded > 0 ? AlertTriangle : CheckCircle2}
              iconClassName={discarded > 0 ? "text-warning" : undefined}
              hint={
                discarded > 0 ? (
                  <span className="text-warning font-medium">
                    {t("today.kpiDiscarded", { liters: formatNumber(discarded) })}
                  </span>
                ) : (
                  t("today.kpiNoDiscarded")
                )
              }
              info={t("today.kpiInfoDiscarded")}
              infoAriaLabel={t("today.kpiInfoDiscarded")}
            />
            <StatCard
              label={t("today.kpiMilked")}
              value={num(k?.milked_today_count)}
              icon={Users}
              hint={t("today.kpiHerd", { count: num(k?.active_animals_count) })}
            />
            {perms.seeSettings && (
              <StatCard
                label={t("today.kpiRevenue")}
                value={formatCurrency(num(k?.total_revenue))}
                icon={Wallet}
              />
            )}
          </>
        )}
      </div>

      {/* Today's sections */}
      {todayQuery.isLoading || !perms.isLoaded ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : todayQuery.error ? (
        <Card>
          <CardContent className="py-8 text-center space-y-3">
            <p className="text-sm text-destructive">{getApiErrorMessage(todayQuery.error, t("today.loadError"))}</p>
            <Button variant="outline" size="sm" onClick={() => todayQuery.refetch()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              {t("today.retry")}
            </Button>
          </CardContent>
        </Card>
      ) : sections.length === 0 ? (
        <Card className="border-success/30 bg-success/5">
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <CheckCircle2 className="h-12 w-12 text-success" aria-hidden />
            <h2 className="text-lg font-semibold">{t("today.allClearTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("today.allClearText")}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {sections.map((section) => (
            <TodaySectionCard
              key={section.key}
              section={section}
              icon={SECTION_ICON[section.key]}
              headerActions={headerActions(section)}
              renderAction={rowAction[section.key]}
              linkFor={section.key === "scale_unsynced" ? () => null : undefined}
            />
          ))}
        </div>
      )}

      <HerdMilkTrendChart />

      {checkId && (
        <PregnancyCheckDialog inseminationId={checkId} isOpen onClose={() => setCheckId(null)} />
      )}
      {eventFor && (
        <AnimalEventLauncher
          key={`${eventFor.animalId}-${eventFor.type}`}
          animalId={eventFor.animalId}
          type={eventFor.type}
          onClose={() => setEventFor(null)}
        />
      )}
    </div>
  );
}
