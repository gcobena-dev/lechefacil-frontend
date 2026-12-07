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

/** How a severity looks: left border, count pill and the row marker. */
export const SEVERITY_STYLE: Record<
  TodaySeverity,
  { border: string; pill: string; dot: string; icon: LucideIcon; iconClass: string }
> = {
  critical: {
    border: "border-l-destructive",
    pill: "bg-destructive text-destructive-foreground border-transparent",
    dot: "bg-destructive",
    icon: AlertOctagon,
    iconClass: "text-destructive",
  },
  warning: {
    border: "border-l-warning",
    pill: "bg-warning text-warning-foreground border-transparent",
    dot: "bg-warning",
    icon: AlertTriangle,
    iconClass: "text-warning",
  },
  info: {
    border: "border-l-border",
    pill: "bg-muted text-foreground border-border",
    dot: "bg-muted-foreground/50",
    icon: Info,
    iconClass: "text-muted-foreground",
  },
};

const VISIBLE = 5;

interface Props {
  section: TodaySection;
  icon: LucideIcon;
  /** Buttons next to the title, for the whole section. */
  headerActions?: ReactNode;
  /** Action(s) for one row; omit for rows that only open the animal. */
  renderAction?: (item: TodayItem) => ReactNode;
  /** Where the row title links to (default: the animal). */
  linkFor?: (item: TodayItem) => string | null;
}

export default function TodaySectionCard({ section, icon: Icon, headerActions, renderAction, linkFor }: Props) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const style = SEVERITY_STYLE[section.severity];
  const items = expanded ? section.items : section.items.slice(0, VISIBLE);
  const hidden = section.items.length - VISIBLE;

  const defaultLink = (item: TodayItem) => (item.animal_id ? `/animals/${item.animal_id}` : null);

  return (
    <Card className={cn("border-l-4 overflow-hidden", style.border)} data-section={section.key}>
      <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 p-3 sm:p-4 pb-2 sm:pb-2">
        <CardTitle className="flex min-w-0 items-center gap-2 text-base">
          <Icon className={cn("h-5 w-5 shrink-0", style.iconClass)} aria-hidden />
          <span className="truncate">{section.title}</span>
          <Badge className={cn("shrink-0 px-2 tabular-nums", style.pill)} title={t(`today.severity.${section.severity}`)}>
            {section.count}
          </Badge>
        </CardTitle>
        {headerActions && <div className="flex shrink-0 flex-wrap justify-end gap-1.5">{headerActions}</div>}
      </CardHeader>
      <CardContent className="p-0">
        <ul className="divide-y divide-border">
          {items.map((item, i) => {
            const href = (linkFor ?? defaultLink)(item);
            const label = [item.tag, item.name].filter(Boolean).join(" · ") || item.name || "-";
            const itemStyle = SEVERITY_STYLE[item.severity];
            return (
              <li
                key={`${item.animal_id ?? item.device_id ?? i}-${item.insemination_id ?? item.protocol_id ?? item.record_id ?? item.shift ?? ""}`}
                className="flex items-center gap-3 px-3 py-2.5 sm:px-4"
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
          <div className="border-t px-3 py-1.5 sm:px-4">
            <Button variant="ghost" size="sm" className="h-8 w-full text-xs" onClick={() => setExpanded((v) => !v)}>
              {expanded ? t("today.showLess") : t("today.showAll", { count: section.items.length })}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
