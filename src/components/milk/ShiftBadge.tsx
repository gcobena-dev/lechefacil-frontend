import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/useTranslation";
import { cn } from "@/lib/utils";

/** Milking shift as people say it: "Mañana" / "Tarde", never AM/PM. */
export function ShiftBadge({ shift, className }: { shift?: string | null; className?: string }) {
  const { t } = useTranslation();
  const isAM = (shift || "AM").toUpperCase() === "AM";
  return (
    <Badge variant={isAM ? "default" : "secondary"} className={cn("shrink-0", className)}>
      {isAM ? t("milk.morning") : t("milk.evening")}
    </Badge>
  );
}

export default ShiftBadge;
