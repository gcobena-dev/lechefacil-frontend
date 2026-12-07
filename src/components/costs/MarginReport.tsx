import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import ReportDateRange, { quickRange, type DateRange } from "@/components/reports/ReportDateRange";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { downloadMarginXlsx, getMarginReport, type MarginLine } from "@/services/farmCosts";
import { formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

/**
 * Monthly income over feed cost (IOFC) and margin (GET /reports/margin):
 * what the milk brought in, minus feed, per litre and per cow per day.
 */
export default function MarginReport() {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const [range, setRange] = useState<DateRange>(() => quickRange("last3Months"));

  const { data, isLoading, error } = useQuery({
    queryKey: ["reports", "margin", range],
    queryFn: () => getMarginReport(range),
  });

  const money = (v: number | null | undefined, digits?: number) => (v == null ? "—" : formatCurrency(v, digits));
  const tone = (v: number | null | undefined) => (v == null ? "" : v < 0 ? "text-destructive" : "");

  const totals = data?.totals;
  const config: ChartConfig = {
    income: { label: t("costs.margin.income"), color: "hsl(var(--primary))" },
    feed: { label: t("costs.margin.feedCost"), color: "hsl(var(--warning))" },
    iofc: { label: t("costs.margin.iofc"), color: "hsl(var(--chart-5))" },
  };
  const chartRows = (data?.months ?? []).map((m) => ({
    label: m.label.split(" ")[0].slice(0, 3),
    full: m.label,
    income: m.income,
    feed: m.feed_cost,
    iofc: m.iofc,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <ReportDateRange value={range} onChange={setRange} />
        <ExportExcelButton className="self-start" onExport={() => downloadMarginXlsx(range)} />
      </div>

      <div className="flex items-start gap-2 rounded-md border border-info/20 bg-info/10 p-3 text-sm">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
        <p className="leading-relaxed">{t("costs.margin.explain")}</p>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(error, t("costs.margin.loadError"))}</p>
      ) : isLoading || !totals ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-20" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3" data-testid="margin-totals">
            <Tile label={t("costs.margin.income")} value={money(totals.income)} hint={sourceHint(t, totals)} />
            <Tile label={t("costs.margin.feedCost")} value={money(totals.feed_cost)} />
            <Tile label={t("costs.margin.iofc")} value={money(totals.iofc)} valueClass={tone(totals.iofc)} strong />
            <Tile
              label={t("costs.margin.perLiter")}
              value={money(totals.iofc_per_liter, 3)}
              valueClass={tone(totals.iofc_per_liter)}
              hint={t("costs.margin.litersHint", { liters: formatNumber(totals.liters, 0) })}
            />
            <Tile
              label={t("costs.margin.perCowDay")}
              value={money(totals.iofc_per_cow_day, 2)}
              valueClass={tone(totals.iofc_per_cow_day)}
              hint={t("costs.margin.cowDaysHint", { days: formatNumber(totals.milking_cow_days, 0) })}
            />
            <Tile
              label={t("costs.margin.margin")}
              value={money(totals.margin)}
              valueClass={tone(totals.margin)}
              hint={t("costs.margin.otherCostsHint", { amount: money(totals.other_costs) })}
            />
          </div>

          {chartRows.length > 0 && (
            <Card>
              <CardContent className="px-2 pt-4 sm:px-6">
                <ChartContainer config={config} className="h-[220px] sm:h-[260px] w-full aspect-auto">
                  <ComposedChart data={chartRows} margin={{ top: 5, right: 4, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={11} />
                    <YAxis tickLine={false} axisLine={false} fontSize={11} width={44} />
                    <ChartTooltip
                      content={
                        <ChartTooltipContent
                          labelFormatter={(_, payload) => payload?.[0]?.payload?.full ?? ""}
                          formatter={(value, name) => (
                            <div className="flex w-full justify-between gap-3">
                              <span className="text-muted-foreground">{config[name as keyof typeof config]?.label}</span>
                              <span className="font-mono tabular-nums">{formatCurrency(Number(value))}</span>
                            </div>
                          )}
                        />
                      }
                    />
                    <Bar dataKey="income" fill="var(--color-income)" radius={[3, 3, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="feed" fill="var(--color-feed)" radius={[3, 3, 0, 0]} maxBarSize={36} />
                    <Line dataKey="iofc" type="monotone" stroke="var(--color-iofc)" strokeWidth={2} dot />
                  </ComposedChart>
                </ChartContainer>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary" />{config.income.label}</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-warning" />{config.feed.label}</span>
                  <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-chart-5" />{config.iofc.label}</span>
                </div>
              </CardContent>
            </Card>
          )}

          <MonthsTable rows={data!.months} totals={totals} money={money} tone={tone} />

          {totals.lots && totals.lots.length > 0 && (
            <div className="space-y-2">
              <h3 className="font-semibold">{t("costs.margin.byLot")}</h3>
              <p className="text-xs text-muted-foreground">{t("costs.margin.byLotHint")}</p>
              <MonthsTable rows={totals.lots} money={money} tone={tone} firstColumn={t("costs.lot")} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function sourceHint(t: (k: string) => string, line: MarginLine) {
  return line.income_source === "deliveries"
    ? t("costs.margin.sourceDeliveries")
    : line.income_source === "production_estimate"
      ? t("costs.margin.sourceProduction")
      : t("costs.margin.sourceMixed");
}

function Tile({
  label,
  value,
  hint,
  valueClass,
  strong,
}: {
  label: string;
  value: string;
  hint?: string;
  valueClass?: string;
  strong?: boolean;
}) {
  return (
    <Card className={cn(strong && "border-primary/40")}>
      <CardContent className="space-y-1 p-3 sm:p-4">
        <p className="text-xs text-muted-foreground line-clamp-2">{label}</p>
        <p className={cn("text-lg sm:text-2xl font-bold tabular-nums", valueClass)}>{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

function MonthsTable({
  rows,
  totals,
  money,
  tone,
  firstColumn,
}: {
  rows: MarginLine[];
  totals?: MarginLine;
  money: (v: number | null | undefined, digits?: number) => string;
  tone: (v: number | null | undefined) => string;
  firstColumn?: string;
}) {
  const { t } = useTranslation();
  const all = totals ? [...rows, totals] : rows;
  return (
    <>
    {/* Phones: one card per month (seven columns do not fit at 390 px) */}
    <ul className="space-y-2 sm:hidden">
      {all.map((m) => (
        <li key={m.key} className={cn("rounded-md border p-3", m.key === "total" && "bg-muted/50")}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold">{m.label}</span>
            <span className={cn("font-bold tabular-nums", tone(m.iofc))}>{money(m.iofc)}</span>
          </div>
          <p className="text-right text-xs text-muted-foreground">{t("costs.margin.iofcShort")}</p>
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <dt className="text-muted-foreground">{t("costs.margin.income")}</dt>
            <dd className="text-right tabular-nums">{money(m.income)}</dd>
            <dt className="text-muted-foreground">{t("costs.margin.feedCost")}</dt>
            <dd className="text-right tabular-nums">{money(m.feed_cost)}</dd>
            <dt className="text-muted-foreground">{t("costs.margin.perLiterShort")}</dt>
            <dd className={cn("text-right tabular-nums", tone(m.iofc_per_liter))}>{money(m.iofc_per_liter, 3)}</dd>
            <dt className="text-muted-foreground">{t("costs.margin.perCowDayShort")}</dt>
            <dd className={cn("text-right tabular-nums", tone(m.iofc_per_cow_day))}>{money(m.iofc_per_cow_day, 2)}</dd>
            <dt className="text-muted-foreground">{t("costs.margin.marginShort")}</dt>
            <dd className={cn("text-right tabular-nums font-medium", tone(m.margin))}>{money(m.margin)}</dd>
          </dl>
        </li>
      ))}
    </ul>
    <div className="hidden rounded-md border overflow-x-auto sm:block">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="sticky left-0 bg-card">{firstColumn ?? t("costs.margin.month")}</TableHead>
            <TableHead className="text-right">{t("costs.margin.incomeShort")}</TableHead>
            <TableHead className="text-right">{t("costs.margin.feedShort")}</TableHead>
            <TableHead className="text-right">{t("costs.margin.iofcShort")}</TableHead>
            <TableHead className="text-right whitespace-nowrap">{t("costs.margin.perLiterShort")}</TableHead>
            <TableHead className="text-right whitespace-nowrap">{t("costs.margin.perCowDayShort")}</TableHead>
            <TableHead className="text-right">{t("costs.margin.marginShort")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {all.map((m) => {
            const isTotal = m.key === "total";
            return (
              <TableRow key={m.key} className={cn(isTotal && "bg-muted/50 font-semibold")}>
                <TableCell className={cn("sticky left-0 whitespace-nowrap", isTotal ? "bg-muted" : "bg-card")}>{m.label}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">{money(m.income)}</TableCell>
                <TableCell className="text-right tabular-nums whitespace-nowrap">{money(m.feed_cost)}</TableCell>
                <TableCell className={cn("text-right tabular-nums whitespace-nowrap font-medium", tone(m.iofc))}>{money(m.iofc)}</TableCell>
                <TableCell className={cn("text-right tabular-nums whitespace-nowrap", tone(m.iofc_per_liter))}>{money(m.iofc_per_liter, 3)}</TableCell>
                <TableCell className={cn("text-right tabular-nums whitespace-nowrap", tone(m.iofc_per_cow_day))}>{money(m.iofc_per_cow_day, 2)}</TableCell>
                <TableCell className={cn("text-right tabular-nums whitespace-nowrap", tone(m.margin))}>{money(m.margin)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
    </>
  );
}
