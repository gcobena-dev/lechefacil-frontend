import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import type { ProgenyMetric } from "@/services/genealogy";
import { cn } from "@/lib/utils";
import { TONE_CLASS, toneOf, useMetricFormat } from "./metricFormat";

interface Props {
  title: string;
  hint: string;
  metrics: ProgenyMetric[];
  /** Without its own border and title: for use inside a Card that already has them. */
  bare?: boolean;
}

/** Figures against the rest of the herd: green better, red worse, grey with too few animals. */
export default function ProgenyMetrics({ title, hint, metrics, bare }: Props) {
  const { t } = useTranslation();
  const fmt = useMetricFormat();
  if (!metrics.length) return null;

  return (
    <div className={cn("space-y-2", !bare && "rounded-lg border p-3")} data-testid={`metrics-${metrics[0].group}`}>
      {!bare && <p className="text-sm font-medium">{title}</p>}
      <ul className="divide-y">
        {metrics.map((m) => {
          const tone = toneOf(m);
          const Icon =
            tone === "good" || tone === "bad"
              ? (m.value ?? 0) < (m.herd_value ?? 0)
                ? TrendingDown
                : TrendingUp
              : Minus;
          return (
            <li key={m.key} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  {t(`animals.family.metric.${m.key}`)}
                  <span className="text-muted-foreground"> · {t(`animals.family.metricHint.${m.key}`)}</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {fmt.basis(m)}
                  {tone === "few" && m.value != null && <> · {t("animals.family.few")}</>}
                </p>
              </div>
              {m.value != null && (
                <div className="shrink-0 text-right">
                  <p className={cn("flex items-center justify-end gap-1.5 font-semibold tabular-nums", TONE_CLASS[tone])}>
                    {tone !== "neutral" && <Icon className="h-4 w-4" />}
                    {fmt.value(m.key, m.value)}
                  </p>
                  {m.herd_value != null && (
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {t("animals.family.herd", { value: fmt.value(m.key, m.herd_value) })}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
