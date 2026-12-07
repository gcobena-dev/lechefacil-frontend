import { useState, useMemo } from "react";
import { useStickyState } from "@/hooks/useStickyState";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "@/hooks/useTranslation";
import { useReproductionKPIs, useReproductiveAnimals } from "@/hooks/useReproductionDashboard";
import {
  useSires,
  useSemenStock,
  useSirePerformanceSummary,
  usePendingPregnancyChecks,
} from "@/hooks/useReproduction";
import { myTenants } from "@/services/auth";
import { getTenantId } from "@/services/config";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Plus,
  ClipboardCheck,
  Package,
  Syringe,
  TrendingUp,
  Baby,
  BarChart3,
  Users,
  List,
  ChevronDown,
} from "lucide-react";
import CompactPeriodSelector, {
  rangeForPeriod,
} from "@/components/reproduction/CompactPeriodSelector";
import CriticalAlertBanner from "@/components/reproduction/CriticalAlertBanner";
import KpiCard from "@/components/reproduction/KpiCard";
import ExtendedReproKpis from "@/components/reproduction/ExtendedReproKpis";
import ReproductiveStatusTabs from "@/components/reproduction/ReproductiveStatusTabs";
import ReproductiveAnimalsTable from "@/components/reproduction/ReproductiveAnimalsTable";
import {
  EMPTY_REPRO_FILTERS,
  type ReproFilterState,
} from "@/components/reproduction/ReproductiveAnimalsFilters";
import ReproductionShortcutCard from "@/components/reproduction/ReproductionShortcutCard";
import ReproductiveStatusChart from "@/components/charts/ReproductiveStatusChart";
import ServicesPerCowChart from "@/components/charts/ServicesPerCowChart";
import InseminationActivityChart from "@/components/charts/InseminationActivityChart";
import SirePerformanceChart from "@/components/charts/SirePerformanceChart";
import {
  REPRODUCTIVE_BUCKETS,
  type ReproductiveBucket,
  type ReproductiveSort,
} from "@/services/reproductionDashboard";

type PeriodKey = "3m" | "6m" | "12m" | "year";

export default function ReproductionDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  // Cómo quedó la tabla se conserva al ir al detalle de una vaca y volver:
  // revisar el hato es entrar y salir de fichas decenas de veces, y volver a
  // poner los mismos filtros cada vez era el trabajo más pesado de la pantalla.
  const [period, setPeriod] = useStickyState<PeriodKey>("prefs:repro:period", "12m");
  const [dateFrom, dateTo] = useMemo(() => rangeForPeriod(period), [period]);
  const [bucket, setBucket] = useStickyState<ReproductiveBucket>(
    "prefs:repro:bucket",
    "alertas"
  );
  const [search, setSearch] = useStickyState("prefs:repro:search", "");
  const [filters, setFilters] = useStickyState<ReproFilterState>(
    "prefs:repro:filters",
    EMPTY_REPRO_FILTERS
  );
  const [sort, setSort] = useStickyState<ReproductiveSort>(
    "prefs:repro:sort",
    "postpartum"
  );
  const [sortDir, setSortDir] = useStickyState<"asc" | "desc">(
    "prefs:repro:sortDir",
    "desc"
  );
  const [page, setPage] = useStickyState("prefs:repro:page", 0);
  const [pageSize, setPageSize] = useStickyState("prefs:repro:pageSize", 10);
  const [siresIncludeInactive, setSiresIncludeInactive] = useState(false);

  const changeBucket = (b: ReproductiveBucket) => {
    setBucket(b);
    setPage(0);
    // Filters are tab-specific; reset them when switching tabs.
    setFilters(EMPTY_REPRO_FILTERS);
  };

  // Mobile: swiping the list moves to the neighbouring tab, stopping at the ends.
  const moveBucket = (delta: number) => {
    const i = REPRODUCTIVE_BUCKETS.indexOf(bucket);
    const next = REPRODUCTIVE_BUCKETS[i + delta];
    if (next) changeBucket(next);
  };

  // Filter state (string arrays) translated into the API query shape.
  const filterParams = useMemo(
    () => ({
      alert_level: filters.alert_level.length ? filters.alert_level : undefined,
      method: filters.method.length ? filters.method : undefined,
      pregnancy_status: filters.pregnancy_status.length
        ? filters.pregnancy_status
        : undefined,
      technician: filters.technician.length ? filters.technician : undefined,
      heat_detected:
        filters.heat_detected.length === 1
          ? filters.heat_detected[0] === "true"
          : undefined,
      last_event_type: filters.last_event_type.length
        ? filters.last_event_type
        : undefined,
      labels: filters.labels.length ? filters.labels : undefined,
    }),
    [filters],
  );

  // Tenant name (reuses cached query from Header)
  const { data: memberships } = useQuery({
    queryKey: ["my-tenants"],
    queryFn: myTenants,
  });
  const activeTenantId = getTenantId();
  const tenantName = memberships?.find((m) => m.tenant_id === activeTenantId)?.tenant_name ?? "";

  const { data: kpis } = useReproductionKPIs(dateFrom, dateTo);
  const { data: animalsData, isFetching: animalsLoading } = useReproductiveAnimals({
    filter: bucket,
    sort,
    sort_dir: sortDir,
    search: search || undefined,
    ...filterParams,
    limit: pageSize,
    offset: page * pageSize,
  });
  const { data: siresData } = useSires({ active_only: true, limit: 100 });
  // All batches in stock: the card shows straws (sum of quantities), not batches
  const { data: semenData } = useSemenStock({ in_stock_only: true, limit: 100 });
  const { data: pendingChecks } = usePendingPregnancyChecks();
  const { data: sirePerfSummary, isFetching: sirePerfLoading } =
    useSirePerformanceSummary({
      date_from: dateFrom,
      date_to: dateTo,
      include_inactive: siresIncludeInactive,
    });

  const sireCount = siresData?.items.length ?? 0;
  const strawsCount = (semenData?.items ?? []).reduce((sum, s) => sum + (s.current_quantity ?? 0), 0);
  const breedsCount = semenData?.breeds_count ?? 0;
  const bucketCounts = animalsData?.bucket_counts ?? {
    alertas: 0,
    inseminadas: 0,
    prenadas: 0,
    vacias: 0,
    sin_inseminar: 0,
    todas: 0,
  };

  const warningCount = useMemo(
    () => kpis?.postpartum_alerts.filter((a) => a.alert_level === "warning").length ?? 0,
    [kpis],
  );

  const prev = kpis?.previous_period ?? null;

  return (
    <div className="space-y-6 min-w-0 max-w-full overflow-x-hidden">
      {/* 1. Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between min-w-0">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl md:text-3xl font-bold">{t("reproduction.title")}</h1>
          <p className="text-sm text-muted-foreground mt-1 truncate">
            {t("reproduction.dashboardSubtitle")}
            {tenantName && ` · ${tenantName}`}
          </p>
        </div>
        <div className="flex flex-col gap-2 w-full md:w-auto md:flex-row md:items-center md:flex-wrap min-w-0">
          <div className="w-full md:w-auto">
            <CompactPeriodSelector value={period} onChange={setPeriod} />
          </div>
          {/* Stacked on phones: side by side both labels were cut at 390 px */}
          <div className="grid grid-cols-1 gap-2 w-full sm:grid-cols-2 md:flex md:w-auto">
            <Button
              variant="outline"
              size="sm"
              className="min-w-0"
              onClick={() => navigate("/reproduction/pregnancy-checks")}
            >
              <ClipboardCheck className="mr-2 h-4 w-4 shrink-0" />
              <span>{t("reproduction.pregnancyCheck")}</span>
            </Button>
            <Button
              size="sm"
              className="min-w-0"
              onClick={() => navigate("/reproduction/inseminations/new")}
            >
              <Plus className="mr-2 h-4 w-4 shrink-0" />
              <span>{t("reproduction.newInsemination")}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 2. Critical banner */}
      <CriticalAlertBanner
        criticalCount={bucketCounts.alertas}
        warningCount={warningCount}
        onReview={() => {
          setBucket("alertas");
          setPage(0);
          setFilters(EMPTY_REPRO_FILTERS);
        }}
      />

      {/* 3. KPIs with deltas */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiCard
          icon={Syringe}
          iconClassName="text-chart-5"
          label={t("reproduction.kpiCowsInseminated")}
          value={kpis?.cows_inseminated ?? 0}
          delta={prev ? (kpis!.cows_inseminated - prev.cows_inseminated) : null}
          info={t("reproduction.kpiCowsInseminatedInfo")}
        />
        <KpiCard
          icon={Package}
          iconClassName="text-chart-1"
          label={t("reproduction.kpiStrawsUsed")}
          value={kpis?.straws_used ?? 0}
          delta={prev ? (kpis!.straws_used - prev.straws_used) : null}
          info={t("reproduction.kpiStrawsUsedInfo")}
        />
        <KpiCard
          icon={BarChart3}
          iconClassName="text-chart-7"
          label={t("reproduction.kpiServicesPerCow")}
          value={kpis?.services_per_cow ?? 0}
          delta={prev ? Number((kpis!.services_per_cow - prev.services_per_cow).toFixed(2)) : null}
          info={t("reproduction.kpiServicesPerCowInfo")}
        />
        <KpiCard
          icon={Baby}
          iconClassName="text-chart-3"
          label={t("reproduction.kpiPregnantPct")}
          value={`${kpis?.pregnant_pct ?? 0}%`}
          delta={prev ? Number((kpis!.pregnant_pct - prev.pregnant_pct).toFixed(1)) : null}
          unit="pp"
          info={t("reproduction.kpiPregnantPctInfo")}
        />
        <KpiCard
          icon={TrendingUp}
          iconClassName="text-chart-6"
          label={t("reproduction.kpiConceptionRate")}
          value={`${kpis?.conception_rate ?? 0}%`}
          delta={prev ? Number((kpis!.conception_rate - prev.conception_rate).toFixed(1)) : null}
          unit="pp"
          info={t("reproduction.kpiConceptionRateInfo")}
        />
      </div>

      {/* 4. Tabs + Unified Table */}
      <div className="space-y-3">
        <ReproductiveStatusTabs
          active={bucket}
          counts={bucketCounts}
          onChange={changeBucket}
        />
        <ReproductiveAnimalsTable
          items={animalsData?.items ?? []}
          bucket={bucket}
          total={animalsData?.total ?? 0}
          isLoading={animalsLoading}
          search={search}
          onSearchChange={(v) => {
            setSearch(v);
            setPage(0);
          }}
          filters={filters}
          onFiltersChange={(f) => {
            setFilters(f);
            setPage(0);
          }}
          sort={sort}
          sortDir={sortDir}
          onSortChange={(s, dir) => {
            setSort(s);
            setSortDir(dir);
            setPage(0);
          }}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          onSwipeNextTab={() => moveBucket(1)}
          onSwipePrevTab={() => moveBucket(-1)}
        />
      </div>

      {/* 5. Shortcut cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <ReproductionShortcutCard
          icon={List}
          title={t("reproduction.inseminations")}
          subtitle={t("reproduction.shortcutInseminationsSubtitle")}
          onClick={() => navigate("/reproduction/inseminations")}
        />
        <ReproductionShortcutCard
          icon={ClipboardCheck}
          title={t("reproduction.pregnancyChecks")}
          subtitle={t("reproduction.shortcutChecksSubtitle", { count: pendingChecks?.length ?? 0 })}
          onClick={() => navigate("/reproduction/pregnancy-checks")}
        />
        <ReproductionShortcutCard
          icon={Users}
          title={t("reproduction.shortcutSireCatalog")}
          subtitle={t("reproduction.shortcutSireCatalogSubtitle", { count: sireCount })}
          onClick={() => navigate("/reproduction/sires")}
        />
        <ReproductionShortcutCard
          icon={Package}
          title={t("reproduction.shortcutSemenInventory")}
          subtitle={[
            t("reproduction.strawsInStock", { count: strawsCount }),
            breedsCount > 0 ? t("reproduction.breedsCount", { count: breedsCount }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          onClick={() => navigate("/reproduction/semen")}
        />
      </div>

      {/* 6. Herd indicators for the period (calving interval, days open, rates) */}
      <ExtendedReproKpis dateFrom={dateFrom} dateTo={dateTo} />

      {/* 7. Analysis accordion */}
      {kpis && (
        <Accordion type="single" collapsible defaultValue="analysis">
          <AccordionItem value="analysis" className="border-none">
            <AccordionTrigger className="hover:no-underline rounded-md border bg-card px-4 py-3 [&>svg]:hidden">
              <div className="flex items-center gap-2 flex-1">
                <TrendingUp className="h-4 w-4 text-success" />
                <span className="text-base font-semibold">
                  {t("reproduction.analysisSection")}
                </span>
                <span className="text-xs text-muted-foreground ml-1">
                  · {t("reproduction.chartsCount", { n: 4 })}
                </span>
              </div>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 data-[state=open]:rotate-180" />
            </AccordionTrigger>
            <AccordionContent className="pt-3">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card>
                  <CardContent className="pt-6">
                    <p className="text-xs text-muted-foreground mb-3 uppercase">
                      {t("reproduction.kpiReproductiveStatus")}
                    </p>
                    <ReproductiveStatusChart data={kpis.status_breakdown} />
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <p className="text-xs text-muted-foreground mb-3 uppercase">
                      {t("reproduction.kpiServicesDistribution")}
                    </p>
                    <ServicesPerCowChart data={kpis.services_distribution} />
                  </CardContent>
                </Card>
                <Card className="lg:col-span-2">
                  <CardContent className="pt-6">
                    <p className="text-xs text-muted-foreground mb-3 uppercase">
                      {t("reproduction.kpiInseminationActivity")}
                    </p>
                    <InseminationActivityChart
                      data={kpis.monthly_activity}
                      trends={kpis.monthly_trends}
                    />
                  </CardContent>
                </Card>
                <Card className="lg:col-span-2">
                  <CardContent className="pt-6">
                    <p className="text-xs text-muted-foreground mb-3 uppercase">
                      {t("reproduction.sirePerformanceChartTitle")}
                    </p>
                    <SirePerformanceChart
                      items={sirePerfSummary?.items ?? []}
                      isLoading={sirePerfLoading}
                      includeInactive={siresIncludeInactive}
                      onIncludeInactiveChange={setSiresIncludeInactive}
                    />
                  </CardContent>
                </Card>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  );
}
