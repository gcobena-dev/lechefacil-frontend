import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronRight, Table2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { ProductionReportData } from "@/services/reports";
import { useTranslation } from "@/hooks/useTranslation";
import { APP_LOCALE, formatNumber } from "@/utils/format";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { dayKeyToDate, periodLabel } from "./periodKeys";

const liters = (v: number) => `${formatNumber(v, 1)} L`;

interface Props {
  reportData: ProductionReportData;
}

/**
 * Liters of each cow on each day. On a computer, a grid (days down, cows across,
 * the day column fixed while it scrolls sideways) with totals; on the phone, one
 * row per day with its total that opens to that day's cows.
 */
export default function DailyDetailReport({ reportData }: Props) {
  const { t } = useTranslation();
  const from = reportData.summary.period_from;
  const to = reportData.summary.period_to;
  const daily = useMemo(() => reportData.daily_by_animal ?? {}, [reportData.daily_by_animal]);

  const days = useMemo(
    () =>
      Object.keys(daily)
        .map((key) => ({ key, date: dayKeyToDate(key, from, to) }))
        .sort((a, b) => b.date.getTime() - a.date.getTime()),
    [daily, from, to],
  );
  // One calendar month at a time: a year of days × cows does not fit a screen
  const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const months = useMemo(() => [...new Set(days.map((d) => monthOf(d.date)))], [days]);
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const month = pickedMonth && months.includes(pickedMonth) ? pickedMonth : months[0];
  const monthDays = useMemo(() => days.filter((d) => monthOf(d.date) === month), [days, month]);
  const monthLabel = (m: string) => {
    const [y, mm] = m.split("-").map(Number);
    return new Date(y, mm - 1, 1).toLocaleDateString(APP_LOCALE, { month: "long", year: "numeric" });
  };

  // Only cows with milk in the month, by tag
  const cows = useMemo(() => {
    const total = new Map<string, number>();
    monthDays.forEach(({ key }) =>
      Object.entries(daily[key] ?? {}).forEach(([id, v]) => total.set(id, (total.get(id) ?? 0) + (v.total_liters || 0))),
    );
    return (reportData.animals ?? [])
      .filter((a) => (total.get(a.id) ?? 0) > 0)
      .map((a) => ({ ...a, total: total.get(a.id) ?? 0 }))
      .sort((a, b) => a.tag.localeCompare(b.tag, undefined, { numeric: true }));
  }, [daily, monthDays, reportData.animals]);
  const dayTotal = (key: string) => Object.values(daily[key] ?? {}).reduce((s, v) => s + (v.total_liters || 0), 0);
  const grandTotal = cows.reduce((s, c) => s + c.total, 0);
  const [open, setOpen] = useState<string | null>(null);

  if (!days.length) {
    return <EmptyState size="sm" icon={Table2} title={t("reports.noProductionInRange")} className="rounded-lg border border-dashed" />;
  }

  const nameOf = new Map(cows.map((c) => [c.id, c]));

  return (
    <div className="space-y-3">
      {months.length > 1 && (
        <Select value={month} onValueChange={(v) => { setPickedMonth(v); setOpen(null); }}>
          <SelectTrigger size="sm" className="w-full sm:w-56" aria-label={t("reports.monthLabel")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {months.map((m) => (
              <SelectItem key={m} value={m}>
                {monthLabel(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {/* Computer: days × cows, scrolls sideways with the day column fixed */}
      <Card className="hidden overflow-hidden md:block">
        <div className="max-h-[36rem] overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 z-20 bg-card">
              <TableRow>
                <TableHead className="sticky left-0 z-30 min-w-28 bg-card">{t("reports.dateLabel")}</TableHead>
                <TableHead className="text-right">{t("reports.total")}</TableHead>
                {cows.map((c) => (
                  <TableHead key={c.id} className="min-w-20 text-right normal-case">
                    <Link to={`/animals/${c.id}`} className="block leading-tight hover:text-primary" title={c.name ?? c.tag}>
                      <span className="font-semibold">{c.tag}</span>
                      {c.name && <span className="block max-w-24 truncate text-xs font-normal">{c.name}</span>}
                    </Link>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {monthDays.map(({ key }) => (
                <TableRow key={key}>
                  <TableCell className="sticky left-0 z-10 bg-card">{periodLabel(key, "daily", from, to)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">{liters(dayTotal(key))}</TableCell>
                  {cows.map((c) => {
                    const v = daily[key]?.[c.id];
                    return (
                      <TableCell
                        key={c.id}
                        className="text-right tabular-nums"
                        title={v?.weight_lb ? t("reports.weighedLb", { lb: formatNumber(v.weight_lb, 1) }) : undefined}
                      >
                        {v?.total_liters ? formatNumber(v.total_liters, 1) : <span className="text-muted-foreground">—</span>}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="sticky bottom-0 z-20">
              <TableRow>
                <TableCell className="sticky left-0 z-10 bg-muted font-semibold">{t("reports.total")}</TableCell>
                <TableCell className="text-right font-semibold tabular-nums">{liters(grandTotal)}</TableCell>
                {cows.map((c) => (
                  <TableCell key={c.id} className="text-right font-semibold tabular-nums">
                    {formatNumber(c.total, 1)}
                  </TableCell>
                ))}
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </Card>

      {/* Phone: one row per day; opens to that day's cows */}
      <ul className="divide-y overflow-hidden rounded-xl border bg-card md:hidden">
        {monthDays.map(({ key }) => {
          const isOpen = open === key;
          const rows = Object.entries(daily[key] ?? {})
            .filter(([, v]) => v.total_liters > 0)
            .sort((a, b) => b[1].total_liters - a[1].total_liters);
          return (
            <li key={key}>
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-2 px-4 py-2.5 text-left"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : key)}
              >
                {isOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                <span className="flex-1">{periodLabel(key, "daily", from, to)}</span>
                <span className="text-xs text-muted-foreground">{t("reports.cowsCount", { count: rows.length })}</span>
                <span className="w-20 text-right font-semibold tabular-nums">{liters(dayTotal(key))}</span>
              </button>
              {isOpen && (
                <ul className="divide-y border-t bg-muted/30">
                  {rows.map(([id, v]) => {
                    const c = nameOf.get(id);
                    return (
                      <li key={id} className="flex items-center gap-2 py-2 pl-10 pr-4 text-sm">
                        <Link to={`/animals/${id}`} className={cn("min-w-0 flex-1 truncate hover:underline")}>
                          <span className="font-medium">{c?.tag ?? "—"}</span>
                          {c?.name && <span className="text-muted-foreground"> · {c.name}</span>}
                        </Link>
                        <span className="tabular-nums">{liters(v.total_liters)}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
        <li className="flex items-center justify-between bg-muted/50 px-4 py-3 font-semibold">
          <span>{t("reports.total")}</span>
          <span className="tabular-nums">{liters(grandTotal)}</span>
        </li>
      </ul>
    </div>
  );
}
