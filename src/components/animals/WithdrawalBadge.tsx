import { AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/useTranslation";
import { formatDateOnly } from "@/utils/format";
import { cn } from "@/lib/utils";

interface WithdrawalBadgeProps {
  inWithdrawal?: boolean | null;
  until?: string | null;
  className?: string;
}

/** "Retiro hasta 12/12/2026": the animal's milk must not be sold today. */
export default function WithdrawalBadge({ inWithdrawal, until, className }: WithdrawalBadgeProps) {
  const { t } = useTranslation();
  if (!inWithdrawal) return null;
  return (
    <Badge
      variant="outline"
      className={cn("shrink-0 gap-1 border-warning/30 bg-warning/15 text-warning", className)}
      title={t("health.inWithdrawal")}
    >
      <AlertTriangle className="h-3 w-3" />
      {until
        ? t("health.withdrawalUntilShort", { date: formatDateOnly(until.slice(0, 10)) })
        : t("health.inWithdrawal")}
    </Badge>
  );
}
