import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { useTranslation } from "@/hooks/useTranslation";
import { getLocalDateString, getTodayLocalDateString } from "@/utils/dateUtils";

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

interface Props {
  value: DateRange;
  onChange: (range: DateRange) => void;
}

/** Date inputs plus the quick ranges used across the report tabs. */
export default function ReportDateRange({ value, onChange }: Props) {
  const { t } = useTranslation();
  const today = getTodayLocalDateString();
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <Field label={t("reports.dateFrom")} htmlFor="report-from">
          <DateInput
            id="report-from"
            value={value.date_from}
            max={value.date_to || today}
            onChange={(e) => e.target.value && onChange({ ...value, date_from: e.target.value })}
          />
        </Field>
        <Field label={t("reports.dateTo")} htmlFor="report-to">
          <DateInput
            id="report-to"
            value={value.date_to}
            min={value.date_from}
            max={today}
            onChange={(e) => e.target.value && onChange({ ...value, date_to: e.target.value })}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        {QUICK.map((r) => (
          <Button key={r} type="button" variant="outline" size="sm" onClick={() => onChange(quickRange(r))}>
            {t(`reports.${r}`)}
          </Button>
        ))}
      </div>
    </div>
  );
}
