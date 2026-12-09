import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { AlertOctagon, AlertTriangle, Info } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";
import type { TodayItem, TodaySection, TodaySeverity } from "@/services/dashboard";
import { visibleRows } from "./visibleRows";

/** How a severity looks: left border, count pill and the row marker. */
const SEVERITY_STYLE: Record<
  TodaySeverity,
  { border: string; pill: "solid" | "warning" | "muted"; dot: string; icon: LucideIcon; iconClass: string }
> = {
  critical: {
    border: "border-l-destructive",
    pill: "solid",
    dot: "bg-destructive",
    icon: AlertOctagon,
    iconClass: "text-destructive",
  },
  warning: {
    border: "border-l-warning",
    pill: "warning",
    dot: "bg-warning",
    icon: AlertTriangle,
    iconClass: "text-warning",
  },
  info: {
    border: "border-l-border",
    pill: "muted",
    dot: "bg-muted-foreground/50",
    icon: Info,
    iconClass: "text-muted-foreground",
  },
};


interface Props {
  section: TodaySection;
  icon: LucideIcon;
  /** Buttons next to the title, for the whole section. */
  headerActions?: ReactNode;
  /** Action(s) for one row; omit for rows that only open the animal. */
  renderAction?: (item: TodayItem) => ReactNode;
  /** Where the row title links to (default: the animal). */
  linkFor?: (item: TodayItem) => string | null;
  className?: string;
}

export default function TodaySectionCard({ section, icon: Icon, headerActions, renderAction, linkFor, className }: Props) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const style = SEVERITY_STYLE[section.severity];
  const visible = visibleRows(section.severity);
  const items = expanded ? section.items : section.items.slice(0, visible);
  const hidden = section.items.length - visible;

  const defaultLink = (item: TodayItem) => (item.animal_id ? `/animals/${item.animal_id}` : null);

  return (
    <Card className={cn("flex flex-col border-l-4 overflow-hidden", style.border, className)} data-section={section.key}>
      <CardHeader className="flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="flex min-w-0 items-center gap-2 text-base">
          <Icon className={cn("h-5 w-5 shrink-0", style.iconClass)} aria-hidden />
          <span className="truncate">{section.title}</span>
          <Badge variant={style.pill} className="shrink-0 tabular-nums" title={t(`today.severity.${section.severity}`)}>
            {section.count}
          </Badge>
        </CardTitle>
        {headerActions && <div className="flex shrink-0 flex-wrap justify-end gap-1.5">{headerActions}</div>}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col p-0">
        {/* Expanded, a long list scrolls inside the card (about 8 rows) instead of
            stretching the card and the page. */}
        <ul className={cn("divide-y divide-border", expanded && "max-h-[32rem] overflow-y-auto overscroll-contain")}>
          {items.map((item, i) => {
            const href = (linkFor ?? defaultLink)(item);
            const label = [item.tag, item.name].filter(Boolean).join(" · ") || item.name || "-";
            const itemStyle = SEVERITY_STYLE[item.severity];
            return (
              <li
                key={`${item.animal_id ?? item.device_id ?? i}-${item.insemination_id ?? item.protocol_id ?? item.record_id ?? item.shift ?? ""}`}
                className="flex items-center gap-3 px-[var(--card-p)] py-2.5"
              >
                <span className={cn("h-2 w-2 shrink-0 rounded-full", itemStyle.dot)} aria-hidden />
                <div className="min-w-0 flex-1">
                  {href ? (
                    <Link to={href} className="block truncate font-medium hover:underline">
                      {label}
                    </Link>
                  ) : (
                    <span className="block truncate font-medium">{label}</span>
                  )}
                  <p
                    className={cn(
                      "text-xs sm:text-sm",
                      item.severity === "critical" ? "text-destructive" : "text-muted-foreground"
                    )}
                  >
                    {item.detail}
                  </p>
                </div>
                {renderAction && <div className="flex shrink-0 items-center gap-1">{renderAction(item)}</div>}
              </li>
            );
          })}
        </ul>
        {hidden > 0 && (
          <div className="mt-auto border-t px-[var(--card-p)] py-1.5">
            <Button variant="ghost" size="sm" className="w-full" onClick={() => setExpanded((v) => !v)}>
              {expanded ? t("today.showLess") : t("today.showAll", { count: section.items.length })}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
