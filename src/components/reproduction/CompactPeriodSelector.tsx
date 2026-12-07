import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTranslation } from "@/hooks/useTranslation";
import { getLocalDateString } from "@/utils/dateUtils";

interface Props {
  value: "3m" | "6m" | "12m" | "year";
  onChange: (v: "3m" | "6m" | "12m" | "year") => void;
}

export default function CompactPeriodSelector({ value, onChange }: Props) {
  const { t } = useTranslation();
  const options: { id: Props["value"]; label: string }[] = [
    { id: "3m", label: t("reproduction.period3Months") },
    { id: "6m", label: t("reproduction.period6Months") },
    { id: "12m", label: t("reproduction.period12Months") },
    { id: "year", label: t("reproduction.periodYear") },
  ];
  // Control segmentado: misma superficie que TabsList, sin paneles.
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as Props["value"])}>
      <TabsList aria-label={t("reproduction.period")}>
        {options.map((o) => (
          <TabsTrigger key={o.id} value={o.id}>
            {o.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function rangeForPeriod(value: Props["value"]): [string, string] {
  const today = new Date();
  const from = new Date(today);
  if (value === "3m") from.setMonth(from.getMonth() - 3);
  else if (value === "6m") from.setMonth(from.getMonth() - 6);
  else if (value === "12m") from.setFullYear(from.getFullYear() - 1);
  else if (value === "year") {
    from.setMonth(0);
    from.setDate(1);
  }
  return [getLocalDateString(from), getLocalDateString(today)];
}
