import { useMemo, useState, type CSSProperties } from "react";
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
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import TodaySectionCard from "@/components/today/TodaySectionCard";
import { visibleRows } from "@/components/today/visibleRows";
import TopProducersCard, { TOP_PRODUCERS_LIMIT } from "@/components/today/TopProducersCard";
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

  // Two columns on wide screens. The top producers open the left column and the
  // sections are split so both columns come out as even as possible (every split
  // is tried: there are only a handful of sections); the last card of each column
  // then stretches to the bottom. `order` is the place on a phone, where everything
  // is one list: the top producers go first.
  type TodayEntry = { kind: "top" } | { kind: "clear" } | { kind: "section"; section: TodaySection };
  const todayColumns = useMemo(() => {
    // Rough heights in px: card header, one row, the "Ver todos" footer, gap.
    const HEADER = 80, ROW = 65, FOOTER = 50, GAP = 16;
    const heightOf = (section: TodaySection) => {
      const rows = Math.min(section.items.length, visibleRows(section.severity));
      return HEADER + rows * ROW + (section.items.length > rows ? FOOTER : 0) + GAP;
    };
    const topHeight = HEADER + TOP_PRODUCERS_LIMIT * 57 + GAP;
    const heights = sections.map(heightOf);
    let best = 0;
    let bestDiff = Infinity;
    if (sections.length <= 14) {
      for (let mask = 0; mask < 1 << sections.length; mask++) {
        let left = topHeight;
        let right = 0;
        heights.forEach((h, i) => (mask & (1 << i) ? (right += h) : (left += h)));
        // The most urgent section opens the right column, next to the top.
        if (sections.length > 0 && !(mask & 1)) continue;
        const diff = Math.abs(left - right);
        if (diff < bestDiff) [best, bestDiff] = [mask, diff];
      }
    } else {
      best = sections.reduce((m, _, i) => (i % 2 ? m : m | (1 << i)), 0);
    }
    const cols: { entry: TodayEntry; order: number }[][] = [[], []];
    cols[0].push({ entry: { kind: "top" }, order: -1 });
    if (sections.length === 0) cols[1].push({ entry: { kind: "clear" }, order: 0 });
    sections.forEach((section, index) => {
      cols[best & (1 << index) ? 1 : 0].push({ entry: { kind: "section", section }, order: index * 2 });
    });
    return cols;
  }, [sections]);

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
      <Button asChild variant="outline" size="sm" title={longLabel}>
        <Link to={props.to} aria-label={longLabel}>
          {label}
        </Link>
      </Button>
    ) : (
      <Button variant="outline" size="sm" title={longLabel} aria-label={longLabel} onClick={props.onClick}>
        {label}
      </Button>
    );

  const serviceAction = (item: TodayItem) =>
    perms.recordReproduction &&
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
      perms.recordReproduction &&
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
        <Button key={s} asChild size="sm">
          <Link to={`/milk/collect?shift=${s}`} aria-label={t("today.action.milkingLong", { shift: t(`today.shift.${s}`) })}>
            <Plus />
            {t("today.action.milking", { shift: t(`today.shift.${s}`) })}
          </Link>
        </Button>
      ));
    }
    if (section.key === "scale_unsynced") {
      return (
        <Button asChild size="sm" variant="outline">
          <Link to="/settings?tab=dispositivos">{t("today.action.devices")}</Link>
        </Button>
      );
    }
    return null;
  };

  const weekdayRaw = new Date().toLocaleDateString(APP_LOCALE, { weekday: "long" });
  const weekday = weekdayRaw.charAt(0).toUpperCase() + weekdayRaw.slice(1);

  return (
    <Page>
      <PageHeader
        title={t("today.title")}
        description={
          <>
            {weekday}, {formatDateLong(new Date())}
            {pendingTotal > 0 && <> · {t("today.pendingCount", { count: pendingTotal })}</>}
          </>
        }
        actions={
          <>
            {perms.seeSettings && (
              <Button variant="outline" onClick={share} disabled={sharing} aria-label={t("today.share")}>
                <Share2 />
                <span className="sr-only sm:not-sr-only sm:whitespace-nowrap">{t("today.share")}</span>
              </Button>
            )}
            <ExportExcelButton
              compact
              size="default"
              onExport={() =>
                downloadXlsx("/api/v1/dashboard/today", {
                  query: { date: today, format: "xlsx" },
                  fallbackName: `hoy_${today}.xlsx`,
                })
              }
            />
            {perms.recordMilk && (
              <Button asChild>
                <Link to="/milk/collect">
                  <Plus />
                  {t("today.registerMilking")}
                </Link>
              </Button>
            )}
          </>
        }
      />

      {/* KPIs of the day */}
      <div className={`grid gap-3 sm:gap-4 grid-cols-2 ${perms.seeSettings ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        {kpisToday.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="space-y-3 p-4 sm:p-5">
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
            {perms.seeMoney && (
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
            <Card key={i} className="space-y-3 p-4 sm:p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : todayQuery.error ? (
        <Card>
          <EmptyState
            size="sm"
            icon={AlertTriangle}
            title={getApiErrorMessage(todayQuery.error, t("today.loadError"))}
            action={
              <Button variant="outline" size="sm" onClick={() => todayQuery.refetch()}>
                <RefreshCw />
                {t("today.retry")}
              </Button>
            }
          />
        </Card>
      ) : (
        // Both columns end at the same height: the last card of each stretches.
        <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2">
          {todayColumns.map((column, c) => (
            <div key={c} className="contents lg:flex lg:flex-col lg:gap-4">
              {column.map(({ entry, order }, i) => {
                const last = i === column.length - 1;
                const stretch = last ? "lg:flex-1" : undefined;
                const key = entry.kind === "section" ? entry.section.key : entry.kind;
                return (
                  <div
                    key={key}
                    // The phone order; inside a desktop column the cards keep their place.
                    style={{ "--today-order": order } as CSSProperties}
                    className={cn("order-[var(--today-order)] lg:order-none", last && "lg:flex lg:flex-1 lg:flex-col")}
                  >
                    {entry.kind === "top" ? (
                      <TopProducersCard date={today} className={stretch} />
                    ) : entry.kind === "clear" ? (
                      <Card className={stretch}>
                        <EmptyState
                          icon={CheckCircle2}
                          title={t("today.allClearTitle")}
                          description={t("today.allClearText")}
                        />
                      </Card>
                    ) : (
                      <TodaySectionCard
                        section={entry.section}
                        icon={SECTION_ICON[entry.section.key]}
                        headerActions={headerActions(entry.section)}
                        renderAction={rowAction[entry.section.key]}
                        linkFor={entry.section.key === "scale_unsynced" ? () => null : undefined}
                        className={stretch}
                      />
                    )}
                  </div>
                );
              })}
            </div>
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
    </Page>
  );
}
