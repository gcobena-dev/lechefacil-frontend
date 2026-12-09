import { useState } from "react";
import { DateInput } from "@/components/ui/date-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/useTranslation";
import { getLocalDateString, getTodayLocalDateString } from "@/utils/dateUtils";
import { formatDateMedium } from "@/utils/format";
import { cn } from "@/lib/utils";

export interface DateRange {
  date_from: string;
  date_to: string;
}

export type QuickRange = "today" | "lastWeek" | "lastMonth" | "last3Months" | "thisYear";

/** A range ending today; "lastMonth" is what every report opens with. */
export function quickRange(range: QuickRange, now: Date = new Date()): DateRange {
  const start = new Date(now);
  switch (range) {
    case "today":
      break;
    case "lastWeek":
      start.setDate(now.getDate() - 7);
      break;
    case "lastMonth":
      start.setMonth(now.getMonth() - 1);
      break;
    case "last3Months":
      start.setMonth(now.getMonth() - 3);
      break;
    case "thisYear":
      start.setMonth(0, 1);
      break;
  }
  return { date_from: getLocalDateString(start), date_to: getLocalDateString(now) };
}

const QUICK: QuickRange[] = ["today", "lastWeek", "lastMonth", "last3Months", "thisYear"];

/** The quick range a range matches, if any. */
export function presetOf(value: DateRange): QuickRange | null {
  return QUICK.find((r) => {
    const q = quickRange(r);
    return q.date_from === value.date_from && q.date_to === value.date_to;
  }) ?? null;
}

interface Props {
  value: DateRange;
  onChange: (range: DateRange) => void;
  className?: string;
}

/**
 * The period of a report or export, the same everywhere: one dropdown with the
 * usual ranges ("Últimos 30 días"…) and "Personalizado", which shows the two
 * dates. With a quick range the dates are shown as text beside it.
 */
export default function ReportDateRange({ value, onChange, className }: Props) {
  const { t } = useTranslation();
  const today = getTodayLocalDateString();
  const preset = presetOf(value);
  const [custom, setCustom] = useState(preset === null);
  const selected = custom || preset === null ? "custom" : preset;

  return (
    <div className={cn("flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center", className)}>
      <Select
        value={selected}
        onValueChange={(v) => {
          if (v === "custom") return setCustom(true);
          setCustom(false);
          onChange(quickRange(v as QuickRange));
        }}
      >
        <SelectTrigger size="sm" className="sm:w-44" aria-label={t("reports.period")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {QUICK.map((r) => (
            <SelectItem key={r} value={r}>
              {t(`reports.range.${r}`)}
            </SelectItem>
          ))}
          <SelectItem value="custom">{t("reports.range.custom")}</SelectItem>
        </SelectContent>
      </Select>
      {selected === "custom" ? (
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <DateInput
            size="sm"
            className="sm:w-40"
            aria-label={t("reports.dateFrom")}
            value={value.date_from}
            max={value.date_to || today}
            onChange={(e) => e.target.value && onChange({ ...value, date_from: e.target.value })}
          />
          <DateInput
            size="sm"
            className="sm:w-40"
            aria-label={t("reports.dateTo")}
            value={value.date_to}
            min={value.date_from}
            max={today}
            onChange={(e) => e.target.value && onChange({ ...value, date_to: e.target.value })}
          />
        </div>
      ) : (
        <span className="text-sm text-muted-foreground tabular-nums">
          {value.date_from === value.date_to
            ? formatDateMedium(value.date_from)
            : `${formatDateMedium(value.date_from)} – ${formatDateMedium(value.date_to)}`}
        </span>
      )}
    </div>
  );
}
