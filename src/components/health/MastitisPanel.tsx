import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Droplets, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UdderStatusBadge } from "@/components/animals/ReproStatusBadge";
import { QuarterGrid } from "@/components/health/UdderTab";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { listHerdUdder } from "@/services/udderTests";
import type { UdderClassification } from "@/services/types";
import { UDDER_CLASSES, UDDER_TONE } from "@/utils/repro";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

/**
 * Udder health of the herd: how many cows are healthy, infected, chronic or
 * cured (by their last tests), and the list, worst first. Tiles filter it.
 */
export default function MastitisPanel() {
  const { t } = useTranslation();
  const perms = usePermissions();
  const [filter, setFilter] = useState<UdderClassification | null>(null);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["udder-tests", "herd"],
    queryFn: () => listHerdUdder(),
  });

  const items = (data?.items ?? []).filter((i) => !filter || i.classification === filter);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {UDDER_CLASSES.map((c) => {
          const active = filter === c;
          return (
            <button
              key={c}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(active ? null : c)}
              title={t(`udder.classHint.${c}`)}
              className={cn(
                "rounded-lg border p-3 text-left transition-colors hover:bg-muted/40",
                active && "ring-2 ring-ring"
              )}
            >
              <span className={cn("inline-block rounded border px-1.5 text-xs font-medium", UDDER_TONE[c])}>
                {t(`udder.class.${c}`)}
              </span>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {isLoading ? <Skeleton className="h-7 w-8" /> : data?.summary?.[c] ?? 0}
              </div>
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : error ? (
        <div className="space-y-2 py-6 text-center">
          <p className="text-sm text-destructive">{getApiErrorMessage(error, t("udder.loadError"))}</p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("common.retry")}
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="py-10 text-center">
          <Droplets className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">{filter ? t("udder.noAnimalsForFilter") : t("udder.noAnimals")}</p>
        </div>
      ) : (
        <ul className="divide-y rounded-lg border">
          {items.map((i) => (
            <li key={i.animal.id} className="flex items-center gap-3 px-3 py-2.5">
              <QuarterGrid test={i.last_test} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <Link to={`/animals/${i.animal.id}?tab=udder`} className="font-medium hover:underline">
                    {i.animal.tag}
                    {i.animal.name ? ` · ${i.animal.name}` : ""}
                  </Link>
                  <UdderStatusBadge status={i.classification} />
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("udder.lastTestOn", { date: formatDateOnly(i.last_test.tested_on) })} ·{" "}
                  {t("udder.testsCount", { count: i.tests_count })}
                  {i.last_test.scc != null ? ` · CCS ${i.last_test.scc}` : ""}
                </p>
              </div>
              {perms.writeHealth && (
                <Button asChild size="sm" variant="outline" className="h-8 shrink-0">
                  <Link to={`/animals/${i.animal.id}?tab=udder&new=1`} aria-label={t("udder.registerTest")}>
                    <span className="sm:hidden">{t("udder.testShort")}</span>
                    <span className="hidden sm:inline">{t("udder.newTest")}</span>
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
