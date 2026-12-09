import { useState } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { usePendingPregnancyChecks } from "@/hooks/useReproduction";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ClipboardCheck } from "lucide-react";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import TablePagination from "@/components/ui/table-pagination";
import { PregnancyCheckDialog } from "@/components/reproduction/PregnancyCheckDialog";
import { formatDateOnly } from "@/utils/format";
import { toDate } from "@/utils/dateUtils";

/** Past this many days since service a check is overdue. */
const OVERDUE_DAYS = 50;

export default function PendingPregnancyChecks() {
  const { t } = useTranslation();
  const { data: items, isLoading } = usePendingPregnancyChecks();
  const [checkDialogId, setCheckDialogId] = useState<string | null>(null);
  // Workers see the list but do not record checks
  const { recordReproduction: canRecord } = usePermissions();

  const pending = items ?? [];
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const pageItems = pending.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <Page width="default">
      <PageHeader
        title={t("reproduction.pendingPregnancyChecks")}
        back="/reproduction"
        backLabel={t("common.back")}
      />

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : pending.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardCheck}
            title={t("reproduction.noPendingChecks")}
            description={t("reproduction.allChecksUpToDate")}
          />
        </Card>
      ) : (
        <div className="space-y-3">
          {pageItems.map((ins) => {
            const daysSince = Math.floor(
              (Date.now() - toDate(ins.service_date).getTime()) / (1000 * 60 * 60 * 24)
            );
            const overdue = daysSince > OVERDUE_DAYS;
            return (
              <Card
                key={ins.id}
                className={canRecord ? "cursor-pointer transition-colors hover:border-primary/50 active:bg-muted/50" : undefined}
                onClick={canRecord ? () => setCheckDialogId(ins.id) : undefined}
              >
                <CardContent className="pt-[var(--card-p)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium">
                        {ins.animal_tag || "-"}{ins.animal_name ? ` - ${ins.animal_name}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t("reproduction.serviceDate")}:{" "}
                        {formatDateOnly(ins.service_date)}
                        {" - "}
                        {t(`reproduction.method${ins.method}`)}
                      </p>
                      {ins.sire_name && (
                        <p className="text-xs text-muted-foreground">
                          {t("reproduction.sire")}: {ins.sire_name}
                        </p>
                      )}
                      {ins.technician && (
                        <p className="text-xs text-muted-foreground">
                          {t("reproduction.technician")}: {ins.technician}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <Badge variant={overdue ? "destructive" : "info"}>
                        {overdue
                          ? t("reproduction.checkOverdue", { days: daysSince })
                          : `${daysSince} ${t("reproduction.daysSinceService").toLowerCase()}`}
                      </Badge>
                      {canRecord && (
                        <Button
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCheckDialogId(ins.id);
                          }}
                        >
                          {t("reproduction.recordCheck")}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {pending.length > pageSize && (
            <TablePagination
              className="rounded-xl border bg-card"
              page={page}
              pageSize={pageSize}
              total={pending.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          )}
        </div>
      )}

      {checkDialogId && (
        <PregnancyCheckDialog
          inseminationId={checkDialogId}
          isOpen={!!checkDialogId}
          onClose={() => setCheckDialogId(null)}
        />
      )}
    </Page>
  );
}
