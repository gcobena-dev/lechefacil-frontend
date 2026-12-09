import { useTranslation } from "@/hooks/useTranslation";
import type { ProgenyMetric } from "@/services/genealogy";

/** Gap to the herd under which a figure counts as "the same": points for rates, share otherwise. */
const SAME = 0.05;
/**
 * A rate (conception, losses, still in herd) is only called better or worse when
 * the gap is clear for how many cases it rests on: |gap| / standard error ≥ 1.65
 * (about 90 % confidence). 7 points over 17 services is luck as often as not.
 */
const Z_CLEAR = 1.65;
const RATES = new Set(["semen_conception", "pregnancy_loss", "heifer_conception", "cow_conception", "still_in_herd"]);

export type Tone = "good" | "bad" | "same" | "few" | "neutral";

export function toneOf(
  m: Pick<ProgenyMetric, "key" | "better" | "value" | "herd_value" | "low_confidence" | "n">
): Tone {
  if (m.value == null || m.herd_value == null) return "few";
  if (m.better === "neutral") return "neutral";
  if (m.low_confidence) return "few";
  const isRate = RATES.has(m.key);
  const diff = isRate ? m.value - m.herd_value : m.herd_value ? (m.value - m.herd_value) / m.herd_value : 0;
  if (Math.abs(diff) < SAME) return "same";
  if (isRate) {
    const p = Math.min(Math.max(m.herd_value, 0.02), 0.98);
    const se = Math.sqrt((p * (1 - p)) / Math.max(m.n, 1));
    if (Math.abs(diff) / se < Z_CLEAR) return "few";
  }
  return diff < 0 === (m.better === "lower") ? "good" : "bad";
}

export const TONE_CLASS: Record<Tone, string> = {
  good: "text-success-strong",
  bad: "text-destructive-strong",
  same: "text-foreground",
  neutral: "text-foreground",
  few: "text-muted-foreground",
};

export function useMetricFormat() {
  const { t } = useTranslation();

  const value = (key: ProgenyMetric["key"], v: number | null | undefined) => {
    if (v == null) return "—";
    switch (key) {
      case "age_first_calving_months":
        return t("animals.family.unitMonths", { value: Math.round(v) });
      case "days_open":
        return t("animals.family.unitDays", { value: Math.round(v) });
      default:
        return `${Math.round(v * 100)} %`;
    }
  };

  /** What the figure rests on: how many daughters, services or pregnancies, and the breakdown. */
  const basis = (m: ProgenyMetric) => {
    const d = m.detail ?? {};
    switch (m.key) {
      case "semen_conception":
        return [
          t("animals.family.basisServices", { count: m.n }),
          d.pending ? t("animals.family.pendingServices", { count: d.pending }) : null,
        ]
          .filter(Boolean)
          .join(" · ");
      case "pregnancy_loss":
        return `${t("animals.family.sireTotal", { count: d.total ?? 0 })}: ${[
          t("animals.family.sireCalved", { count: d.calved ?? 0 }),
          t("animals.family.sireLost", { count: d.lost ?? 0 }),
          d.ongoing ? t("animals.family.sireOngoing", { count: d.ongoing }) : null,
          d.unknown ? t("animals.family.sireUnknown", { count: d.unknown }) : null,
        ]
          .filter(Boolean)
          .join(", ")}`;
      case "still_in_herd": {
        const left = [
          d.sold ? t("animals.family.leftSold", { count: d.sold }) : null,
          d.culled ? t("animals.family.leftCulled", { count: d.culled }) : null,
          d.dead ? t("animals.family.leftDead", { count: d.dead }) : null,
        ].filter(Boolean);
        return [t("animals.family.basisDaughters", { count: m.n }), ...left].join(" · ");
      }
      default:
        return t("animals.family.basisDaughters", { count: m.n });
    }
  };

  return { value, basis };
}
