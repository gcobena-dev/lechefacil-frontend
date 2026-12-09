import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Scale } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { getMilkReconciliation } from "@/services/milkDeliveries";
import { getTodayLocalDateString, getTodayPlusDaysLocalDateString } from "@/utils/dateUtils";
import { formatDateOnly, formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

type Period = "7" | "30" | "month";

function range(period: Period) {
  const to = getTodayLocalDateString();
  if (period === "month") return { date_from: `${to.slice(0, 7)}-01`, date_to: to };
  return { date_from: getTodayPlusDaysLocalDateString(-(Number(period) - 1)), date_to: to };
}

/**
 * Milk produced vs discarded for withdrawal vs delivered over a period
 * (GET /milk-deliveries/reconciliation). A positive difference is sellable
 * milk that never reached a buyer.
 */
export default function ReconciliationCard() {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const seeMoney = usePermissions().seeMoney;
  const [period, setPeriod] = useState<Period>("7");
  const [showDays, setShowDays] = useState(false);
  const params = range(period);
  const { data, isLoading, error } = useQuery({
    queryKey: ["milk-deliveries", "reconciliation", params.date_from, params.date_to],
    queryFn: () => getMilkReconciliation(params),
    staleTime: 60 * 1000,
  });

  const n = (v: unknown) => Number(v) || 0;
  const totals = data?.totals;
  const days = (data?.days ?? []).filter((d) => n(d.produced) > 0 || n(d.delivered) > 0).reverse();
  const diff = n(totals?.difference);
  const deliveredAmount = n(totals?.delivered_amount);
  const qualityAdj = n(totals?.quality_adjustment);
  const signed = (v: number) => `${v > 0 ? "+" : ""}${formatCurrency(v)}`;

  const tiles = totals
    ? [
        { key: "produced", label: t("milk.reconciliation.produced"), value: n(totals.produced) },
        { key: "discarded", label: t("milk.reconciliation.discarded"), value: n(totals.discarded_withdrawal), tone: n(totals.discarded_withdrawal) > 0 ? "text-warning-strong" : undefined },
        { key: "sellable", label: t("milk.reconciliation.sellable"), value: n(totals.sellable) },
        { key: "delivered", label: t("milk.reconciliation.delivered"), value: n(totals.delivered) },
        {
          key: "difference",
          label: t("milk.reconciliation.difference"),
          value: diff,
          tone: Math.abs(diff) < 0.05 ? "text-success-strong" : diff > 0 ? "text-warning-strong" : "text-destructive",
          hint: t("milk.reconciliation.differenceHint"),
        },
      ]
    : [];

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 space-y-0 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2">
            <Scale className="h-5 w-5" />
            {t("milk.reconciliation.title")}
          </CardTitle>
          <CardDescription>{t("milk.reconciliation.description")}</CardDescription>
        </div>
        <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <SelectTrigger size="sm" className="w-full sm:w-[180px]" aria-label={t("milk.reconciliation.period")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="7">{t("milk.reconciliation.last7")}</SelectItem>
            <SelectItem value="30">{t("milk.reconciliation.last30")}</SelectItem>
            <SelectItem value="month">{t("milk.reconciliation.thisMonth")}</SelectItem>
          </SelectContent>
        </Select>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : error ? (
          <p className="text-sm text-destructive">{getApiErrorMessage(error, t("milk.reconciliation.loadError"))}</p>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {tiles.map((tile) => (
                <div
                  key={tile.key}
                  className={cn("rounded-lg border p-3", tile.key === "difference" && "col-span-2 sm:col-span-1")}
                  title={tile.hint}
                >
                  <dt className="text-xs text-muted-foreground">{tile.label}</dt>
                  <dd className={cn("text-lg font-bold tabular-nums", tile.tone)}>
                    {tile.key === "difference" && tile.value > 0 ? "+" : ""}
                    {formatNumber(tile.value)} L
                  </dd>
                </div>
              ))}
            </dl>
            {seeMoney && deliveredAmount > 0 && (
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-lg border bg-muted/30 p-3 text-sm" data-testid="reconciliation-money">
                <span>
                  <span className="text-muted-foreground">{t("milk.lab.deliveredAmount")}: </span>
                  <span className="font-medium tabular-nums">{formatCurrency(deliveredAmount)}</span>
                </span>
                <span>
                  <span className="text-muted-foreground">{t("milk.lab.adjustment")}: </span>
                  <span className={cn("font-medium tabular-nums", qualityAdj > 0 ? "text-success-strong" : qualityAdj < 0 ? "text-destructive" : "")}>
                    {qualityAdj === 0 ? formatCurrency(0) : signed(qualityAdj)}
                  </span>
                </span>
                <span>
                  <span className="text-muted-foreground">{t("milk.lab.amountWithQuality")}: </span>
                  <span className="font-semibold tabular-nums">{formatCurrency(n(totals?.delivered_amount_with_quality))}</span>
                </span>
              </div>
            )}
            {days.length === 0 ? (
              <EmptyState size="sm" icon={Scale} title={t("milk.reconciliation.noData")} />
            ) : (
              <>
                <Button variant="ghost" size="sm" onClick={() => setShowDays((v) => !v)}>
                  {showDays ? t("milk.reconciliation.hideDays") : t("milk.reconciliation.showDays")}
                </Button>
                {showDays && (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("milk.reconciliation.date")}</TableHead>
                          <TableHead className="text-right">{t("milk.reconciliation.produced")}</TableHead>
                          <TableHead className="text-right">{t("milk.reconciliation.discarded")}</TableHead>
                          <TableHead className="text-right">{t("milk.reconciliation.delivered")}</TableHead>
                          <TableHead className="text-right">{t("milk.reconciliation.difference")}</TableHead>
                          {qualityAdj !== 0 && <TableHead className="text-right">{t("milk.lab.adjustment")}</TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {days.map((d) => (
                          <TableRow key={d.date}>
                            <TableCell className="whitespace-nowrap">{formatDateOnly(d.date)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(n(d.produced))}</TableCell>
                            <TableCell className={cn("text-right tabular-nums", n(d.discarded_withdrawal) > 0 && "text-warning-strong")}>
                              {formatNumber(n(d.discarded_withdrawal))}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(n(d.delivered))}</TableCell>
                            <TableCell className={cn("text-right tabular-nums font-medium", n(d.difference) > 0.05 ? "text-warning-strong" : n(d.difference) < -0.05 ? "text-destructive" : "")}>
                              {formatNumber(n(d.difference))}
                            </TableCell>
                            {qualityAdj !== 0 && (
                              <TableCell className={cn("text-right tabular-nums", n(d.quality_adjustment) > 0 ? "text-success-strong" : n(d.quality_adjustment) < 0 ? "text-destructive" : "")}>
                                {n(d.quality_adjustment) === 0 ? "—" : signed(n(d.quality_adjustment))}
                              </TableCell>
                            )}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
