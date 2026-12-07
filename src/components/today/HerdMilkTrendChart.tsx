import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { BarChart3 } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { getMilkReconciliation } from "@/services/milkDeliveries";
import { getTodayLocalDateString, getTodayPlusDaysLocalDateString } from "@/utils/dateUtils";
import { formatDateOnly, formatNumber } from "@/utils/format";

/**
 * Litres of the whole herd per day over the last 30 days, split into sellable
 * milk and milk discarded because the cow was in withdrawal. Reads the
 * reconciliation endpoint, which already has both per day.
 */
export default function HerdMilkTrendChart() {
  const { t } = useTranslation();
  const dateTo = getTodayLocalDateString();
  const dateFrom = getTodayPlusDaysLocalDateString(-29);
  const { data, isLoading } = useQuery({
    queryKey: ["milk-deliveries", "reconciliation", dateFrom, dateTo],
    queryFn: () => getMilkReconciliation({ date_from: dateFrom, date_to: dateTo }),
    staleTime: 5 * 60 * 1000,
  });

  const rows = (data?.days ?? []).map((d) => ({
    date: d.date,
    sellable: Number(d.sellable) || 0,
    discarded: Number(d.discarded_withdrawal) || 0,
  }));
  const total = rows.reduce((s, r) => s + r.sellable + r.discarded, 0);
  const hasData = total > 0;

  const config: ChartConfig = {
    sellable: { label: t("today.trendSellable"), color: "hsl(var(--primary))" },
    discarded: { label: t("today.trendDiscarded"), color: "hsl(var(--warning))" },
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle>{t("today.trendTitle")}</CardTitle>
        <CardDescription>
          {hasData ? t("today.trendTotal", { liters: formatNumber(total, 0) }) : t("today.trendDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-[200px] w-full" />
        ) : !hasData ? (
          <EmptyState size="sm" icon={BarChart3} title={t("today.trendEmpty")} />
        ) : (
          <ChartContainer config={config} className="h-[200px] sm:h-[240px] w-full aspect-auto">
            <BarChart data={rows} margin={{ top: 5, right: 4, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(v: string) => `${v.slice(8, 10)}/${v.slice(5, 7)}`}
                interval="preserveStartEnd"
                minTickGap={16}
                tick={{ fontSize: 10 }}
              />
              <YAxis tick={{ fontSize: 10 }} width={40} tickFormatter={(v: number) => `${v}L`} />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) => formatDateOnly(payload?.[0]?.payload?.date)}
                    formatter={(value, name) => (
                      <span>
                        {config[name as string]?.label}: <strong>{formatNumber(Number(value))} L</strong>
                      </span>
                    )}
                  />
                }
              />
              <Bar dataKey="sellable" stackId="milk" fill="var(--color-sellable)" isAnimationActive={false} />
              <Bar
                dataKey="discarded"
                stackId="milk"
                fill="var(--color-discarded)"
                radius={[3, 3, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          </ChartContainer>
        )}
        {hasData && (
          <div className="mt-2 flex items-center justify-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-primary" /> {t("today.trendSellable")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-warning" /> {t("today.trendDiscarded")}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
