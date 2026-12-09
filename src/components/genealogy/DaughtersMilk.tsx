import { Info, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import type { ProgenyProduction } from "@/services/genealogy";
import { liters, useIndexLabel } from "./progenyFormat";
import { formatDateOnly } from "@/utils/format";
import { cn } from "@/lib/utils";

const TONE = {
  up: "text-success",
  down: "text-destructive",
  same: "text-muted-foreground",
};

/** How the daughters milk against the rest of the herd at the same lactation stage. */
export default function DaughtersMilk({ data }: { data: ProgenyProduction }) {
  const { t } = useTranslation();
  const indexLabel = useIndexLabel();

  if (!data.daughters_with_data || data.index == null || data.avg_liters == null || data.expected_liters == null) {
    return (
      <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">{t("animals.family.daughtersMilk")}</p>
        <p>{t("animals.family.daughtersNone", { days: data.min_milking_days })}</p>
      </div>
    );
  }
  const label = indexLabel(data.index);
  const Icon = label.tone === "up" ? TrendingUp : label.tone === "down" ? TrendingDown : Minus;

  return (
    <div className="space-y-2 rounded-lg border p-3" data-testid="daughters-milk">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="text-sm font-medium">{t("animals.family.daughtersMilk")}</p>
        <p className="text-xs text-muted-foreground">
          {formatDateOnly(data.date_from)} – {formatDateOnly(data.date_to)}
        </p>
      </div>
      <p className={cn("flex items-center gap-2 text-xl font-semibold", TONE[label.tone])}>
        <Icon className="h-5 w-5 shrink-0" />
        {label.text}
      </p>
      <p className="text-sm">
        {t("animals.family.daughtersVsHerd", { avg: liters(data.avg_liters), expected: liters(data.expected_liters) })}
      </p>
      <p className="text-xs text-muted-foreground">
        {t("animals.family.daughtersCount", { count: data.daughters_with_data })}
        {data.low_confidence && <> · {t("animals.family.daughtersFew")}</>}
      </p>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {t("animals.family.daughtersMilkExplain")}
      </p>
    </div>
  );
}
