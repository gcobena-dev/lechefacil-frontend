import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/useTranslation";
import { getLactationCurve } from "@/services/analysis";
import { formatDateOnly, formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

interface Row {
  dim: number;
  sellable?: number;
  discarded?: number;
  fitted?: number | null;
}

/**
 * Litres per day of one lactation by days in milk (sellable vs discarded for
 * withdrawal), with the fitted curve and what it projects for 305 days.
 * Everything comes computed from GET /lactations/{id}/curve.
 */
export default function LactationCurveChart({ lactationId }: { lactationId: string }) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({
    queryKey: ["lactation-curve", lactationId],
    queryFn: () => getLactationCurve(lactationId),
    staleTime: 5 * 60 * 1000,
  });

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const out: Row[] = data.points.map((p) => ({
      dim: p.dim,
      sellable: p.sellable_liters,
      discarded: p.discarded_liters,
      fitted: p.fitted_liters,
    }));
    const lastDim = out.length ? out[out.length - 1].dim : 0;
    // After the last record, the fitted curve is the projection
    for (const f of data.fitted_curve) if (f.dim > lastDim) out.push({ dim: f.dim, fitted: f.liters });
    return out.sort((a, b) => a.dim - b.dim);
  }, [data]);

  if (isLoading) return <Skeleton className="h-[220px] w-full" />;
  if (error) return <p className="text-sm text-destructive">{getApiErrorMessage(error, t("animals.curve.loadError"))}</p>;
  if (!data || data.points.length === 0) {
    return <p className="py-4 text-center text-sm text-muted-foreground">{t("animals.curve.empty")}</p>;
  }

  const hasFit = data.fitted_curve.length > 0;
  const config: ChartConfig = {
    sellable: { label: t("animals.curve.sellable"), color: "hsl(var(--primary))" },
    discarded: { label: t("animals.curve.discarded"), color: "hsl(var(--warning))" },
    fitted: { label: t("animals.curve.fitted"), color: "hsl(var(--chart-5))" },
  };
  const proj = data.projection_305;
  const confidenceTone =
    proj.confidence === "high" ? "border-success/40 text-success" : proj.confidence === "low" ? "border-warning/40 text-warning" : "";

  const stats = [
    { key: "total", label: t("animals.curve.totalToDate"), value: `${formatNumber(data.total_liters, 0)} L`,
      sub: data.discarded_liters > 0 ? t("animals.curve.discardedSub", { liters: formatNumber(data.discarded_liters, 0) }) : undefined },
    { key: "peak", label: t("animals.curve.peak"),
      value: data.peak ? `${formatNumber(data.peak.liters)} L` : "—",
      sub: data.peak ? t("animals.curve.peakSub", { dim: data.peak.dim, date: formatDateOnly(data.peak.date) }) : undefined },
    { key: "avg", label: t("animals.curve.average"),
      value: data.average_daily_liters == null ? "—" : `${formatNumber(data.average_daily_liters)} L`,
      sub: t("animals.curve.recordedDays", { count: data.recorded_days }) },
    { key: "proj", label: t("animals.curve.projection305"),
      value: proj.liters == null ? "—" : `${formatNumber(proj.liters, 0)} L`, sub: undefined },
  ];

  return (
    <div className="space-y-3" data-testid="lactation-curve">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.key} className="rounded-lg border p-2.5 min-w-0">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className="text-base font-semibold tabular-nums">{s.value}</dd>
            {s.sub && <dd className="text-xs text-muted-foreground">{s.sub}</dd>}
          </div>
        ))}
      </dl>

      <ChartContainer config={config} className="h-[220px] sm:h-[260px] w-full aspect-auto">
        <ComposedChart data={rows} margin={{ top: 5, right: 8, left: -8, bottom: 12 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis
            dataKey="dim"
            type="number"
            domain={[0, (max: number) => Math.max(max, hasFit ? 305 : max)]}
            tickLine={false}
            axisLine={false}
            fontSize={11}
            tickFormatter={(v: number) => String(v)}
            label={{ value: t("animals.curve.dimAxis"), position: "insideBottomRight", offset: -2, fontSize: 10 }}
          />
          <YAxis tickLine={false} axisLine={false} fontSize={11} width={36} />
          <ChartTooltip
            content={
              <ChartTooltipContent
                labelFormatter={(_, payload) => t("animals.curve.tooltipDim", { dim: payload?.[0]?.payload?.dim ?? "" })}
                formatter={(value, name) => (
                  <div className="flex w-full justify-between gap-3">
                    <span className="text-muted-foreground">{config[name as keyof typeof config]?.label}</span>
                    <span className="font-mono tabular-nums">{formatNumber(Number(value))} L</span>
                  </div>
                )}
              />
            }
          />
          <Bar dataKey="sellable" stackId="l" fill="var(--color-sellable)" maxBarSize={8} isAnimationActive={false} />
          <Bar dataKey="discarded" stackId="l" fill="var(--color-discarded)" maxBarSize={8} isAnimationActive={false} />
          {hasFit && (
            <Line
              dataKey="fitted"
              type="monotone"
              stroke="var(--color-fitted)"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ChartContainer>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-primary" />{config.sellable.label}</span>
        {data.discarded_liters > 0 && (
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-warning" />{config.discarded.label}</span>
        )}
        {hasFit && (
          <span className="flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-foreground/70" />{config.fitted.label}</span>
        )}
      </div>

      <div className="rounded-md bg-muted/50 p-3 text-sm space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{t("animals.curve.projectionTitle")}</span>
          {proj.confidence && (
            <Badge variant="outline" className={cn("text-xs", confidenceTone)}>
              {t(`animals.curve.confidence.${proj.confidence}`)}
            </Badge>
          )}
        </div>
        <p className="text-muted-foreground text-xs leading-relaxed">{t(`animals.curve.method.${proj.method}`)}</p>
      </div>
    </div>
  );
}
