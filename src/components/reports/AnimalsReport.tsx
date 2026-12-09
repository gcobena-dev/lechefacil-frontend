import { useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { Gauge, LogOut, Milk, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { useTranslation } from "@/hooks/useTranslation";
import {
  downloadPDFReport,
  downloadReportXlsx,
  generateAnimalsReport,
  type AnimalsReportData,
  type ReportRequest,
} from "@/services/reports";
import { getAnimalStatusTone } from "@/utils/status-colors";
import { formatNumber } from "@/utils/format";
import { cn } from "@/lib/utils";
import ReportDateRange, { quickRange, type DateRange } from "./ReportDateRange";
import { ExportPdfButton, KpiSkeleton, ReportError, ReportToolbar } from "./ReportToolbar";
import { AnimalFilterChips, AnimalFiltersButton } from "./ReportAnimalFilters";
import { NO_ANIMAL_FILTERS, toRequestFilters, type AnimalFilterValues } from "./animalFilters";
import SortableHeader from "./SortableHeader";
import { useSortableTable } from "./useSortableTable";
import TablePagination from "@/components/ui/table-pagination";

type Row = AnimalsReportData["animals"][number];
const MIN_RANK_DAYS = 7;
type SortKey = "tag" | "status" | "total_liters" | "milking_days" | "avg_per_day";

/**
 * The herd in the range: how many are in it and left, how many were milked,
 * and each cow's liters per milking day (comparable whatever the number of
 * milkings a day), as a ranking and a sortable table.
 */
export default function AnimalsReport() {
  const { t } = useTranslation();
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));
  const [filters, setFilters] = useState<AnimalFilterValues>(NO_ANIMAL_FILTERS);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const params = (format: ReportRequest["format"]): ReportRequest => ({
    ...range,
    format,
    filters: toRequestFilters(filters),
  });
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["reports", "animals", range, filters],
    queryFn: async () => (await generateAnimalsReport(params("json"))).data as AnimalsReportData,
    placeholderData: keepPreviousData,
  });

  // Only animals with milk in the range: the rest add nothing to a production ranking
  const milked = useMemo(() => (data?.animals ?? []).filter((a) => (a.milking_days ?? 0) > 0), [data]);
  const { sortedRows, sortKey, sortDir, toggleSort } = useSortableTable<Row, SortKey>(
    milked,
    (r, k) => (k === "tag" || k === "status" ? (r[k] ?? "") : (r[k] ?? 0)),
    "avg_per_day",
    "desc",
  );
  const onSort = (k: string) => toggleSort(k as SortKey);
  // Sorted first, then one page: the order holds across pages
  const pageRows = sortedRows.slice(page * pageSize, (page + 1) * pageSize);

  // A cow milked two days is not a ranking: ask for a week of milkings (or the whole range if shorter)
  const minDays = Math.min(MIN_RANK_DAYS, Math.max(...milked.map((r) => r.milking_days ?? 0), 0));
  const top = milked
    .filter((r) => (r.milking_days ?? 0) >= minDays)
    .sort((a, b) => (b.avg_per_day ?? 0) - (a.avg_per_day ?? 0))
    .slice(0, 10);
  const chartConfig: ChartConfig = { avg_per_day: { label: t("reports.litersPerDayLabel"), color: "hsl(var(--chart-1))" } };

  const s = data?.summary;
  const label = (r: Row) => (r.name ? `${r.tag} · ${r.name}` : r.tag);
  const status = (r: Row) => (
    <Badge variant="outline" className={cn("border", getAnimalStatusTone(r.status_code ?? ""))}>
      {r.status}
    </Badge>
  );

  return (
    <div className="space-y-4">
      <ReportToolbar
        actions={
          <>
            <ExportExcelButton onExport={() => downloadReportXlsx("animals", params("xlsx"))} />
            <ExportPdfButton onExport={async () => downloadPDFReport(await generateAnimalsReport(params("pdf")))} />
          </>
        }
      >
        <ReportDateRange value={range} onChange={(v) => { setRange(v); setPage(0); }} />
        <AnimalFiltersButton value={filters} onChange={(v) => { setFilters(v); setPage(0); }} />
      </ReportToolbar>
      <AnimalFilterChips value={filters} onChange={(v) => { setFilters(v); setPage(0); }} />

      {error ? (
        <ReportError error={error} fallback={t("reports.animalsReportError")} onRetry={() => refetch()} retrying={isFetching} />
      ) : isLoading || !s ? (
        <>
          <KpiSkeleton />
          <Skeleton className="h-72 w-full rounded-xl" />
        </>
      ) : (
        <div className={cn("space-y-4 transition-opacity", isFetching && "opacity-60")} aria-busy={isFetching}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={Users} label={t("reports.inHerd")} value={s.active_animals} />
            <StatCard icon={LogOut} label={t("reports.leftHerd")} value={s.inactive_animals} hint={t("reports.leftHerdHint")} />
            <StatCard icon={Milk} label={t("reports.milkedAnimals")} value={s.milking_animals ?? milked.length} />
            <StatCard
              icon={Gauge}
              label={t("reports.perCowDay")}
              value={formatNumber(s.avg_per_cow_day ?? 0, 1)}
              unit="L"
              info={t("reports.perCowDayInfo")}
            />
          </div>

          {milked.length === 0 ? (
            <EmptyState size="sm" icon={Milk} title={t("reports.noProductionInRange")} className="rounded-lg border border-dashed" />
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>{t("reports.topByPerDay")}</CardTitle>
                  <CardDescription>{t("reports.topByPerDayHint", { count: minDays })}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ChartContainer config={chartConfig} className="aspect-auto w-full" style={{ height: top.length * 32 + 16 }}>
                    <BarChart data={top.map((r) => ({ ...r, label: r.tag }))} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }}>
                      <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                      <XAxis type="number" hide />
                      <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} fontSize={12} width={48} />
                      <ChartTooltip
                        content={
                          <ChartTooltipContent
                            labelFormatter={(_, p) => (p?.[0]?.payload ? label(p[0].payload as Row) : "")}
                          />
                        }
                      />
                      <Bar dataKey="avg_per_day" isAnimationActive={false} fill="var(--color-avg_per_day)" radius={[0, 3, 3, 0]} maxBarSize={22}>
                        <LabelList
                          dataKey="avg_per_day"
                          position="right"
                          className="fill-foreground"
                          fontSize={11}
                          formatter={(v: number) => formatNumber(v, 1)}
                        />
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                </CardContent>
              </Card>

              <div className="overflow-hidden rounded-xl border bg-card">
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <SortableHeader label={t("reports.animalLabel")} sortKey="tag" activeKey={sortKey} direction={sortDir} onSort={onSort} />
                      <SortableHeader label={t("reports.animalStatus")} sortKey="status" activeKey={sortKey} direction={sortDir} onSort={onSort} />
                      <SortableHeader label={t("reports.litersLabel")} sortKey="total_liters" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
                      <SortableHeader label={t("reports.milkingDays")} sortKey="milking_days" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
                      <SortableHeader label={t("reports.litersPerDayLabel")} sortKey="avg_per_day" activeKey={sortKey} direction={sortDir} onSort={onSort} align="right" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.map((r) => (
                      <TableRow key={r.tag}>
                        <TableCell className="font-medium">{label(r)}</TableCell>
                        <TableCell>{status(r)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(r.total_liters, 1)}</TableCell>
                        <TableCell className="text-right tabular-nums">{r.milking_days}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{formatNumber(r.avg_per_day ?? 0, 1)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <ul className="divide-y md:hidden">
                {pageRows.map((r) => (
                  <li key={r.tag} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="truncate font-medium">{label(r)}</p>
                      {status(r)}
                    </div>
                    <div className="text-right">
                      <p className="font-semibold tabular-nums">{t("reports.litersPerDay", { value: formatNumber(r.avg_per_day ?? 0, 1) })}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {t("reports.litersInDays", { liters: formatNumber(r.total_liters, 0), count: r.milking_days ?? 0 })}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={sortedRows.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
