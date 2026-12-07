import { formatDateLong } from "@/utils/format";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/useTranslation";

interface HealthSummaryCardsProps {
  inWithdrawal: boolean;
  withdrawalUntil?: string | null;
}

export default function HealthSummaryCards({
  inWithdrawal,
  withdrawalUntil,
}: HealthSummaryCardsProps) {
  const { t } = useTranslation();

  const getHealthStatus = () => {
    if (inWithdrawal) {
      return {
        icon: AlertTriangle,
        label: t("health.inWithdrawal"),
        variant: "warning" as const,
        iconClass: "bg-warning/15 text-warning-strong",
      };
    }
    return {
      icon: ShieldCheck,
      label: t("health.healthy"),
      variant: "success" as const,
      iconClass: "bg-success/12 text-success-strong",
    };
  };

  const status = getHealthStatus();

  const formatDate = (dateString: string) => formatDateLong(dateString);

  return (
    <div className="grid gap-4 md:grid-cols-2 mb-4">
      <Card>
        <CardContent className="pt-[var(--card-p)]">
          <div className="flex items-center gap-3">
            <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", status.iconClass)}>
              <status.icon className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">{t("health.healthStatus")}</p>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-[var(--card-p)]">
          <div>
            <p className="text-sm text-muted-foreground">{t("health.withdrawalPeriod")}</p>
            {inWithdrawal && withdrawalUntil ? (
              <div className="mt-1">
                <p className="font-medium text-warning-strong">
                  {t("health.until")}: {formatDate(withdrawalUntil)}
                </p>
              </div>
            ) : (
              <p className="text-muted-foreground mt-1">{t("health.noActiveWithdrawal")}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
