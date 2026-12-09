import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DollarSign, Milk, Scale, Users } from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { SectionHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { generateFinancialReport, type FinancialReportData } from "@/services/reports";
import { formatNumber } from "@/utils/format";
import ExportExcelButton from "@/components/common/ExportExcelButton";
import { downloadReportXlsx } from "@/services/reports";
import ReportDateRange, { quickRange, type DateRange } from "./ReportDateRange";
import { KpiSkeleton, ReportError, ReportToolbar } from "./ReportToolbar";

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
    <div className="space-y-4">
      <ReportToolbar
        actions={<ExportExcelButton onExport={() => downloadReportXlsx("financial", { ...range, period: "monthly" })} />}
      >
        <ReportDateRange value={range} onChange={setRange} />
      </ReportToolbar>

      {error ? (
        <ReportError error={error} fallback={t("reports.financialReportError")} onRetry={() => refetch()} retrying={isFetching} />
      ) : isLoading ? (
        <KpiSkeleton />
      ) : !s ? (
        <EmptyState size="sm" icon={DollarSign} title={t("reports.noDataAvailable")} className="rounded-lg border border-dashed" />
      ) : (
        <>
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            <StatCard icon={DollarSign} label={t("reports.deliveryRevenue")} value={formatCurrency(deliveryRevenue)} />
            <StatCard icon={Milk} label={t("reports.litersDeliveredShort")} value={formatNumber(delivered, 0)} unit="L" />
            <StatCard
              icon={Scale}
              label={t("reports.pricePerDeliveredLiter")}
              hint={t("reports.pricePerDeliveredLiterHint")}
              value={pricePerDeliveredLiter !== null ? formatCurrency(pricePerDeliveredLiter, 3) : "—"}
            />
            <StatCard
              icon={Milk}
              label={t("reports.productionValue")}
              value={formatCurrency(s.production_revenue)}
              hint={t("reports.productionValueHint", { liters: formatNumber(s.total_liters_produced) })}
            />
          </div>

          <div className="space-y-3">
            <SectionHeader title={t("reports.byBuyer")} />
            {buyers.length === 0 ? (
              <EmptyState size="sm" icon={Users} title={t("reports.noDeliveriesInRange")} className="rounded-lg border border-dashed" />
            ) : (
              <div className="divide-y overflow-hidden rounded-xl border bg-card">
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

