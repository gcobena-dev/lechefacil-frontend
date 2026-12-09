import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { BarChart3, DollarSign, Gauge, Milk, Scale, Truck, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/hooks/usePermissions";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableFooter, TableHeader, TableRow } from "@/components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import {
  downloadPDFReport,
  downloadReportXlsx,
  generateProductionReport,
  type ProductionReportData,
  type ReportRequest,
} from "@/services/reports";
import { formatNumber } from "@/utils/format";
import ReportDateRange, { quickRange, type DateRange } from "./ReportDateRange";
import { ExportPdfButton, KpiSkeleton, ReportError, ReportToolbar } from "./ReportToolbar";
import { AnimalFilterChips, AnimalFiltersButton } from "./ReportAnimalFilters";
import { NO_ANIMAL_FILTERS, toRequestFilters, type AnimalFilterValues } from "./animalFilters";
import DailyDetailReport from "./DailyDetailReport";
import SortableHeader from "./SortableHeader";
import { useSortableTable } from "./useSortableTable";
import { periodLabel, periodSortValue } from "./periodKeys";

type Period = "daily" | "weekly" | "monthly";

interface PeriodRow {
  key: string;
  label: string;
  order: number;
  produced: number;
  delivered: number;
  revenue: number;
}
type SortKey = "order" | "produced" | "delivered" | "revenue";

const L = (v: number, digits = 1) => `${formatNumber(v, digits)} L`;

/**
 * Milk of the range: what was milked and delivered, per cow and day, what the
 * buyers paid, by day/week/month and per cow. Revenue is always what the buyers
 * paid for the deliveries, the same figure as the financial tab.
 */
export default function ProductionReport() {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  // Workers and vets see liters, not money (the API leaves the money out for them)
  const money = usePermissions().seeMoney;
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));
  const [period, setPeriod] = useState<Period>("daily");
  const [filters, setFilters] = useState<AnimalFilterValues>(NO_ANIMAL_FILTERS);
  const [view, setView] = useState("summary");

  const params = (format: ReportRequest["format"]): ReportRequest => ({
    ...range,
    period,
    format,
    filters: toRequestFilters(filters),
  });

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["reports", "production", range, period, filters],
    queryFn: async () => (await generateProductionReport(params("json"))).data as ProductionReportData,
    placeholderData: keepPreviousData,
  });

  const rows = useMemo<PeriodRow[]>(() => {
    if (!data) return [];
    const { period_from: from, period_to: to } = data.summary;
    const keys = new Set([
      ...Object.keys(data.period_production_data ?? {}),
      ...Object.keys(data.period_delivery_data ?? {}),
    ]);
    return [...keys]
      .map((key) => ({
        key,
        label: periodLabel(key, period, from, to),
        order: periodSortValue(key, period, from, to),
        produced: data.period_production_data?.[key] ?? 0,
        delivered: data.period_delivery_data?.[key] ?? 0,
        revenue: data.period_delivery_revenue?.[key] ?? 0,
      }))
      .sort((a, b) => a.order - b.order);
  }, [data, period]);

  const { sortedRows, sortKey, sortDir, toggleSort } = useSortableTable<PeriodRow, SortKey>(
    rows,
    (row, key) => row[key],
    "order",
    "desc",
  );
  const onSort = (k: string) => toggleSort(k as SortKey);
  const totals = rows.reduce(
    (acc, r) => ({
      produced: acc.produced + r.produced,
      delivered: acc.delivered + r.delivered,
      revenue: acc.revenue + r.revenue,
    }),
    { produced: 0, delivered: 0, revenue: 0 },
  );

  const s = data?.summary;
  const chartConfig: ChartConfig = {
    produced: { label: t("reports.litersProduced"), color: "hsl(var(--chart-1))" },
    delivered: { label: t("reports.litersDelivered"), color: "hsl(var(--chart-2))" },
  };
  const periodTitle = t(`reports.byPeriodTitle.${period}`);

  return (
    <div className="space-y-4">
      <ReportToolbar
        actions={
          <>
            <ExportExcelButton onExport={() => downloadReportXlsx("production", params("xlsx"))} />
            <ExportPdfButton
              onExport={async () => downloadPDFReport(await generateProductionReport(params("pdf")))}
            />
          </>
        }
      >
        <ReportDateRange value={range} onChange={setRange} />
        {/* Grouping and filters share a row on the phone */}
        <div className="grid grid-cols-2 gap-2 sm:flex">
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger size="sm" className="sm:w-36" aria-label={t("reports.groupBy")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="daily">{t("reports.groupDaily")}</SelectItem>
            <SelectItem value="weekly">{t("reports.groupWeekly")}</SelectItem>
            <SelectItem value="monthly">{t("reports.groupMonthly")}</SelectItem>
          </SelectContent>
        </Select>
          <AnimalFiltersButton value={filters} onChange={setFilters} />
        </div>
      </ReportToolbar>
      <AnimalFilterChips value={filters} onChange={setFilters} />

      {error ? (
        <ReportError error={error} fallback={t("reports.productionReportError")} onRetry={() => refetch()} retrying={isFetching} />
      ) : isLoading || !s ? (
        <>
          <KpiSkeleton count={money ? 6 : 4} className={money ? "lg:grid-cols-3" : "lg:grid-cols-4"} />
          <Skeleton className="h-72 w-full rounded-xl" />
        </>
      ) : (
        <div className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"} aria-busy={isFetching}>
          <div className={cn("grid grid-cols-2 gap-3", money ? "lg:grid-cols-3" : "lg:grid-cols-4")}>
            <StatCard icon={Milk} label={t("reports.litersProduced")} value={formatNumber(s.total_liters_produced, 0)} unit="L" />
            <StatCard
              icon={Truck}
              label={t("reports.litersDelivered")}
              value={formatNumber(s.total_liters_delivered, 0)}
              unit="L"
              hint={
                s.total_liters_produced > 0
                  ? t("reports.deliveredShare", {
                      pct: formatNumber(s.retention_percentage, 0),
                      diff: formatNumber(Math.abs(s.retention_difference), 0),
                    })
                  : undefined
              }
            />
            {money && (
              <StatCard
                icon={DollarSign}
                label={t("reports.deliveryRevenue")}
                value={formatCurrency(s.delivery_revenue ?? 0)}
                hint={t("reports.deliveryRevenueHint")}
              />
            )}
            <StatCard
              icon={Users}
              label={t("reports.milkingCows")}
              value={formatNumber(s.avg_milking_cows ?? 0, 1)}
              hint={t("reports.milkingCowsHint")}
            />
            <StatCard
              icon={Gauge}
              label={t("reports.perCowDay")}
              value={formatNumber(s.avg_per_cow_day ?? 0, 1)}
              unit="L"
              info={t("reports.perCowDayInfo")}
            />
            {money && (
              <StatCard
                icon={Scale}
                label={t("reports.pricePerDeliveredLiter")}
                hint={t("reports.pricePerDeliveredLiterHint")}
                value={
                  s.total_liters_delivered > 0 ? formatCurrency((s.delivery_revenue ?? 0) / s.total_liters_delivered, 3) : "—"
                }
              />
            )}
          </div>

          <Tabs value={view} onValueChange={setView} className="mt-4 space-y-4">
            <TabsList>
              <TabsTrigger value="summary">{t("reports.viewChart")}</TabsTrigger>
              <TabsTrigger value="periods">{periodTitle}</TabsTrigger>
              <TabsTrigger value="cows">{t("reports.viewByCow")}</TabsTrigger>
            </TabsList>

            <TabsContent value="summary" className="space-y-4">
              {rows.length === 0 ? (
                <EmptyState size="sm" icon={BarChart3} title={t("reports.noProductionInRange")} className="rounded-lg border border-dashed" />
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("reports.producedVsDelivered")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ChartContainer config={chartConfig} className="aspect-auto h-[240px] w-full sm:h-[300px]">
                      {rows.length > 14 ? (
                        <LineChart data={rows} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} minTickGap={24} />
                          <YAxis tickLine={false} axisLine={false} fontSize={11} width={40} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Line dataKey="produced" isAnimationActive={false} type="monotone" stroke="var(--color-produced)" strokeWidth={2} dot={false} />
                          <Line dataKey="delivered" isAnimationActive={false} type="monotone" stroke="var(--color-delivered)" strokeWidth={2} dot={false} />
                        </LineChart>
                      ) : (
                        <BarChart data={rows} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} />
                          <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                          <YAxis tickLine={false} axisLine={false} fontSize={11} width={40} />
                          <ChartTooltip content={<ChartTooltipContent />} />
                          <Bar dataKey="produced" isAnimationActive={false} fill="var(--color-produced)" radius={[3, 3, 0, 0]} maxBarSize={32} />
                          <Bar dataKey="delivered" isAnimationActive={false} fill="var(--color-delivered)" radius={[3, 3, 0, 0]} maxBarSize={32} />
                        </BarChart>
                      )}
                    </ChartContainer>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-chart-1" />{chartConfig.produced.label}</span>
                      <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-chart-2" />{chartConfig.delivered.label}</span>
                    </div>
                  </CardContent>
                </Card>
              )}

              {data.top_producers?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle>{t("reports.topProducers")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ol className="divide-y">
                      {data.top_producers.slice(0, 5).map((a, i) => (
                        <li key={a.animal_tag} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                          <span className="w-6 shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                          <span className="min-w-0 flex-1 truncate">
                            <span className="font-medium">{a.animal_tag}</span>
                            {a.animal_name && <span className="text-muted-foreground"> · {a.animal_name}</span>}
                          </span>
                          <span className="text-right">
                            <span className="block font-semibold tabular-nums">{t("reports.litersPerDay", { value: formatNumber(a.avg_per_day, 1) })}</span>
                            <span className="block text-xs text-muted-foreground tabular-nums">{L(a.total_liters, 0)}</span>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="periods">
              {rows.length === 0 ? (
                <EmptyState size="sm" icon={BarChart3} title={t("reports.noProductionInRange")} className="rounded-lg border border-dashed" />
              ) : (
                <>
                  <Card className="hidden overflow-hidden md:block">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <SortableHeader label={t("reports.dateLabel")} sortKey="order" activeKey={sortKey} direction={sortDir} onSort={onSort} />
                          <SortableHeader label={t("reports.produced")} sortKey="produced" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
                          <SortableHeader label={t("reports.delivered")} sortKey="delivered" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
                          {money && <SortableHeader label={t("reports.revenue")} sortKey="revenue" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sortedRows.map((r) => (
                          <TableRow key={r.key}>
                            <TableCell>{r.label}</TableCell>
                            <TableCell className="text-right tabular-nums">{r.produced ? L(r.produced) : "—"}</TableCell>
                            <TableCell className="text-right tabular-nums">{r.delivered ? L(r.delivered) : "—"}</TableCell>
                            {money && <TableCell className="text-right tabular-nums">{r.revenue ? formatCurrency(r.revenue) : "—"}</TableCell>}
                          </TableRow>
                        ))}
                      </TableBody>
                      <TableFooter>
                        <TableRow className="font-semibold">
                          <TableCell>{t("reports.total")}</TableCell>
                          <TableCell className="text-right tabular-nums">{L(totals.produced)}</TableCell>
                          <TableCell className="text-right tabular-nums">{L(totals.delivered)}</TableCell>
                          {money && <TableCell className="text-right tabular-nums">{formatCurrency(totals.revenue)}</TableCell>}
                        </TableRow>
                      </TableFooter>
                    </Table>
                  </Card>
                  <ul className="divide-y overflow-hidden rounded-xl border bg-card md:hidden">
                    <li className="grid grid-cols-[1fr_auto_auto] gap-x-3 bg-muted/50 px-4 py-2 text-xs font-medium uppercase text-muted-foreground">
                      <span>{t("reports.dateLabel")}</span>
                      <span className="w-20 text-right">{t("reports.produced")}</span>
                      <span className="w-20 text-right">{money ? t("reports.revenue") : t("reports.delivered")}</span>
                    </li>
                    {sortedRows.map((r) => (
                      <li key={r.key} className="grid grid-cols-[1fr_auto_auto] items-baseline gap-x-3 px-4 py-2.5 text-sm">
                        <span>
                          {r.label}
                          {money && r.delivered > 0 && (
                            <span className="block text-xs text-muted-foreground tabular-nums">
                              {t("reports.deliveredShort", { liters: L(r.delivered) })}
                            </span>
                          )}
                        </span>
                        <span className="w-20 text-right font-medium tabular-nums">{r.produced ? L(r.produced) : "—"}</span>
                        <span className="w-20 text-right tabular-nums">
                          {money ? (r.revenue ? formatCurrency(r.revenue) : "—") : r.delivered ? L(r.delivered) : "—"}
                        </span>
                      </li>
                    ))}
                    <li className="grid grid-cols-[1fr_auto_auto] gap-x-3 bg-muted/50 px-4 py-3 text-sm font-semibold">
                      <span>{t("reports.total")}</span>
                      <span className="w-20 text-right tabular-nums">{L(totals.produced, 0)}</span>
                      <span className="w-20 text-right tabular-nums">
                        {money ? formatCurrency(totals.revenue) : L(totals.delivered, 0)}
                      </span>
                    </li>
                  </ul>
                </>
              )}
            </TabsContent>

            <TabsContent value="cows">
              <DailyDetailReport reportData={data} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
