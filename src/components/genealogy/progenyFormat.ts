import { useTranslation } from "@/hooks/useTranslation";

/** Below this difference the daughters count as "the same as the herd". */
const SAME_PCT = 3;

export const liters = (n: number) => n.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function useIndexLabel() {
  const { t } = useTranslation();
  return (index: number) => {
    const pct = Math.round(index * 100);
    if (Math.abs(pct) < SAME_PCT) return { text: t("animals.family.daughtersIndexSame"), tone: "same" as const };
    return pct > 0
      ? { text: t("animals.family.daughtersIndexUp", { pct }), tone: "up" as const }
      : { text: t("animals.family.daughtersIndexDown", { pct: Math.abs(pct) }), tone: "down" as const };
  };
}
