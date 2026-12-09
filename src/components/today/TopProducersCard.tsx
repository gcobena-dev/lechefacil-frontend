import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Trophy, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AnimalPhotoLightbox } from "@/components/animals/AnimalPhotoLightbox";
import { useTranslation } from "@/hooks/useTranslation";
import { getTopProducers } from "@/services/dashboard";
import { formatNumber } from "@/utils/format";
import { cn } from "@/lib/utils";

export const TOP_PRODUCERS_LIMIT = 5;

/** The day's five best producers (GET /dashboard/top-producers), as on the old dashboard. */
export default function TopProducersCard({ date, className }: { date: string; className?: string }) {
  const { t } = useTranslation();
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "top-producers", date, TOP_PRODUCERS_LIMIT],
    queryFn: () => getTopProducers(date, TOP_PRODUCERS_LIMIT),
    staleTime: 5 * 60 * 1000,
    refetchInterval: 5 * 60 * 1000,
  });
  const top = data?.top_producers ?? [];

  return (
    <Card className={cn("flex flex-col overflow-hidden", className)} data-section="top_producers">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-5 w-5 shrink-0 text-primary" aria-hidden />
          <span className="truncate">{t("dashboard.topProducersToday")}</span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 p-0">
        {isLoading ? (
          <div className="space-y-3 px-[var(--card-p)] pb-[var(--card-p)]">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : top.length === 0 ? (
          <p className="px-[var(--card-p)] pb-[var(--card-p)] text-sm text-muted-foreground">
            {t("dashboard.noData")}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {top.map((animal, index) => {
              const liters = Number(animal.today_liters) || 0;
              return (
                <li key={animal.animal_id} className="flex items-center gap-3 px-[var(--card-p)] py-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground tabular-nums">
                    {index + 1}
                  </span>
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-border bg-muted">
                    <AnimalPhotoLightbox
                      animalId={animal.animal_id}
                      primaryUrl={animal.primary_photo_url}
                      primarySignedUrl={animal.primary_photo_signed_url}
                      alt={animal.name}
                      className="h-full w-full"
                      thumbClassName="h-full w-full"
                    />
                  </div>
                  <Link to={`/animals/${animal.animal_id}`} className="min-w-0 flex-1 hover:underline">
                    <span className="block truncate font-medium">
                      {[animal.tag, animal.name].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-semibold tabular-nums">{formatNumber(liters, 1)} L</span>
                    {animal.trend === "up" ? (
                      <TrendingUp className="h-3.5 w-3.5 text-success" aria-hidden />
                    ) : animal.trend === "down" ? (
                      <TrendingDown className="h-3.5 w-3.5 text-warning" aria-hidden />
                    ) : null}
                    {animal.trend_percentage && (
                      <span className="hidden text-xs text-muted-foreground tabular-nums sm:inline">{animal.trend_percentage}</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
