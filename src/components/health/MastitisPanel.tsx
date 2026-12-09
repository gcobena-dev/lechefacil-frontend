import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Droplets, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import TablePagination from "@/components/ui/table-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { UdderStatusBadge } from "@/components/animals/ReproStatusBadge";
import { QuarterGrid } from "@/components/health/UdderTab";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { listHerdUdder } from "@/services/udderTests";
import type { UdderClassification } from "@/services/types";
import { UDDER_CLASSES } from "@/utils/repro";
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
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const pageItems = items.slice(page * pageSize, (page + 1) * pageSize);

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
              onClick={() => {
                setFilter(active ? null : c);
                setPage(0);
              }}
              title={t(`udder.classHint.${c}`)}
              className={cn(
                "rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                active && "border-primary ring-2 ring-ring"
              )}
            >
              <UdderStatusBadge status={c} />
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
        <EmptyState
          size="sm"
          icon={AlertTriangle}
          title={getApiErrorMessage(error, t("udder.loadError"))}
          action={
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw />
              {t("common.retry")}
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState size="sm" icon={Droplets} title={filter ? t("udder.noAnimalsForFilter") : t("udder.noAnimals")} />
      ) : (
        <div className="overflow-hidden rounded-lg border">
        <ul className="divide-y">
          {pageItems.map((i) => (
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
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link to={`/animals/${i.animal.id}?tab=udder&new=1`} aria-label={t("udder.registerTest")}>
                    <span className="sm:hidden">{t("udder.testShort")}</span>
                    <span className="hidden sm:inline">{t("udder.newTest")}</span>
                  </Link>
                </Button>
              )}
            </li>
          ))}
        </ul>
        {items.length > pageSize && (
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={items.length}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
          />
        )}
        </div>
      )}
    </div>
  );
}
