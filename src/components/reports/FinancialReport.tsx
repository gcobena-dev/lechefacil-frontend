import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, DollarSign, Milk, RefreshCw, Scale, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { generateFinancialReport, type FinancialReportData } from "@/services/reports";
import { formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { downloadReportXlsx } from "@/services/reports";
import ReportDateRange, { quickRange, type DateRange } from "./ReportDateRange";

/**
 * Money in the period. The API's `total_revenue` adds the value of what was
 * milked to what buyers paid for — the same milk counted twice — so this tab
 * only shows the two figures side by side and derives the price per litre from
 * deliveries alone.
 */
export default function FinancialReport() {
  const { t } = useTranslation();
  const formatCurrency = useFormatCurrency();
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["reports", "financial", range],
    queryFn: async () => {
      const res = await generateFinancialReport({ ...range, period: "monthly", format: "json" });
      return res.data as FinancialReportData;
    },
  });

  const s = data?.summary;
  const delivered = s?.total_liters_delivered ?? 0;
  const deliveryRevenue = s?.delivery_revenue ?? 0;
  const pricePerDeliveredLiter = delivered > 0 ? deliveryRevenue / delivered : null;
  const buyers = (data?.buyer_breakdown ?? []).map((b) => ({
    ...b,
    share: deliveryRevenue > 0 ? (b.total_revenue / deliveryRevenue) * 100 : 0,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <ReportDateRange value={range} onChange={setRange} />
        <ExportExcelButton
          className="self-start"
          onExport={() => downloadReportXlsx("financial", { ...range, period: "monthly" })}
        />
      </div>

      {error ? (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm flex flex-col sm:flex-row sm:items-center gap-3">
          <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
          <span className="flex-1">{getApiErrorMessage(error, t("reports.financialReportError"))}</span>
          <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isFetching ? "animate-spin" : ""}`} />
            {t("common.retry")}
          </Button>
        </div>
      ) : isLoading || !s ? (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <Kpi icon={DollarSign} label={t("reports.deliveryRevenue")} value={formatCurrency(deliveryRevenue)} />
            <Kpi icon={Milk} label={t("reports.litersDeliveredShort")} value={`${formatNumber(delivered)} L`} />
            <Kpi
              icon={Scale}
              label={t("reports.pricePerDeliveredLiter")}
              value={pricePerDeliveredLiter !== null ? formatCurrency(pricePerDeliveredLiter) : "—"}
            />
            <Kpi
              icon={Milk}
              label={t("reports.productionValue")}
              value={formatCurrency(s.production_revenue)}
              hint={t("reports.productionValueHint", { liters: formatNumber(s.total_liters_produced) })}
            />
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold flex items-center gap-2">
              <Users className="h-4 w-4" />
              {t("reports.byBuyer")}
            </h3>
            {buyers.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("reports.noDeliveriesInRange")}</p>
            ) : (
              <div className="rounded-md border divide-y">
                {buyers.map((b) => (
                  <div key={b.buyer_name} className="p-3 space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium truncate">{b.buyer_name}</span>
                      <span className="tabular-nums font-semibold">{formatCurrency(b.total_revenue)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                        <div className="h-full bg-primary" style={{ width: `${Math.min(100, b.share)}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground tabular-nums w-12 text-right">
                        {formatNumber(b.share, 0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof DollarSign;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4 space-y-1">
        <div className="flex items-center gap-2 text-muted-foreground text-xs">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="line-clamp-2">{label}</span>
        </div>
        <p className="text-xl sm:text-2xl font-bold tabular-nums">{value}</p>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}
