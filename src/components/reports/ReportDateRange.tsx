import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
        <div className="space-y-1.5">
          <Label htmlFor="report-from">{t("reports.dateFrom")}</Label>
          <Input
            id="report-from"
            type="date"
            value={value.date_from}
            max={value.date_to || today}
            onChange={(e) => e.target.value && onChange({ ...value, date_from: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="report-to">{t("reports.dateTo")}</Label>
          <Input
            id="report-to"
            type="date"
            value={value.date_to}
            min={value.date_from}
            max={today}
            onChange={(e) => e.target.value && onChange({ ...value, date_to: e.target.value })}
          />
        </div>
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
