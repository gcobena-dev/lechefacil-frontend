import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, TrendingDown } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ReproStatusBadge } from "@/components/animals/ReproStatusBadge";
import type { ReproStatus } from "@/services/types";
import { useTranslation } from "@/hooks/useTranslation";
import { getLowProducers } from "@/services/analysis";
import { formatNumber } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";

/**
 * Cows in milk producing least compared with cows at a similar stage of
 * lactation (GET /dashboard/low-producers), with the reason in words.
 */
export default function LowProducersCard() {
  const { t } = useTranslation();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard", "low-producers"],
    queryFn: () => getLowProducers({ limit: 10 }),
    staleTime: 5 * 60 * 1000,
  });

  return (
    <Card data-testid="low-producers">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingDown className="h-5 w-5" />
          {t("reports.lowProducers.title")}
        </CardTitle>
        <CardDescription>{t("reports.lowProducers.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-32 w-full" />
        ) : error ? (
          <p className="text-sm text-destructive">{getApiErrorMessage(error, t("reports.lowProducers.loadError"))}</p>
        ) : !data || data.items.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{t("reports.lowProducers.empty")}</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {data.items.map((c) => (
              <li key={c.animal_id}>
                <Link
                  to={`/animals/${c.animal_id}?tab=lactations`}
                  className="flex items-start gap-3 p-3 transition-colors hover:bg-muted/50"
                >
                  <span className="mt-0.5 w-5 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">
                    {c.rank}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-medium">
                        {c.tag}
                        {c.name && <span className="text-muted-foreground font-normal"> · {c.name}</span>}
                      </span>
                      {c.repro_status && <ReproStatusBadge status={c.repro_status as ReproStatus} className="text-xs" />}
                    </div>
                    <p className="text-sm tabular-nums">
                      <span className="font-semibold">{t("reports.lowProducers.perDay", { liters: formatNumber(c.recent_avg_liters) })}</span>
                      <span className="text-muted-foreground">
                        {" "}
                        {t(c.peer_scope === "similar_dim" ? "reports.lowProducers.vsSimilar" : "reports.lowProducers.vsHerd", {
                          liters: formatNumber(c.peer_avg_liters),
                        })}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground leading-relaxed">{c.reason}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Badge variant="outline" className="border-destructive/40 text-destructive tabular-nums">
                      {c.change_pct > 0 ? "+" : ""}
                      {c.change_pct}%
                    </Badge>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {data && data.items.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">{t("reports.lowProducers.footer", { total: data.total })}</p>
        )}
      </CardContent>
    </Card>
  );
}
