import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Droplets, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { UdderStatusBadge } from "@/components/animals/ReproStatusBadge";
import UdderTestForm from "@/components/health/UdderTestForm";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/use-toast";
import { QUARTERS, deleteUdderTest, listAnimalUdderTests, type UdderTest } from "@/services/udderTests";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { invalidateUdderQueries } from "@/lib/queryInvalidation";
import { cn } from "@/lib/utils";

const POSITIVE = new Set(["1", "2", "3"]);

/** Four quarter cells laid out like the udder (front row, rear row). */
export function QuarterGrid({ test }: { test: UdderTest }) {
  const { t } = useTranslation();
  return (
    <div className="grid w-[92px] shrink-0 grid-cols-2 gap-1" aria-label={t("udder.quartersLabel")}>
      {QUARTERS.map((q) => {
        const v = test.quarters?.[q];
        return (
          <div
            key={q}
            title={`${t(`udder.quarterLong.${q}`)}: ${v ? t(`udder.score.${v}`) : "-"}`}
            className={cn(
              "flex h-7 items-center justify-center gap-1 rounded border text-[11px] font-semibold",
              !v
                ? "text-muted-foreground"
                : POSITIVE.has(v)
                  ? v === "3"
                    ? "border-destructive/40 bg-destructive/10 text-destructive-strong"
                    : "border-warning/40 bg-warning/15 text-warning-strong"
                  : "border-success/30 bg-success/12 text-success-strong"
            )}
          >
            <span className="opacity-70">{q}</span>
            <span>{v ?? "-"}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function UdderTab({ animalId, startWithForm = false }: { animalId: string; startWithForm?: boolean }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const perms = usePermissions();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(startWithForm && perms.writeHealth);
  const [deleting, setDeleting] = useState<UdderTest | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["udder-tests", "animal", animalId],
    queryFn: () => listAnimalUdderTests(animalId),
  });

  const del = useMutation({
    mutationFn: (id: string) => deleteUdderTest(id),
    onSuccess: () => {
      void invalidateUdderQueries(queryClient);
      toast({ title: t("udder.deleted") });
      setDeleting(null);
    },
    onError: (e) => toast({ variant: "destructive", title: getApiErrorMessage(e, t("udder.deleteError")) }),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-semibold">{t("udder.title")}</h3>
          <UdderStatusBadge status={data?.classification} />
        </div>
        {perms.writeHealth && !showForm && (
          <Button size="sm" onClick={() => setShowForm(true)}>
            <Plus />
            {t("udder.newTest")}
          </Button>
        )}
      </div>

      {showForm && <UdderTestForm animalId={animalId} onDone={() => setShowForm(false)} />}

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
        !showForm && (
          <EmptyState size="sm" icon={Droplets} title={t("udder.noTests")} description={t("udder.noTestsHint")} />
        )
      ) : (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-muted-foreground">{t("udder.history")}</h4>
          <ul className="space-y-2">
            {items.map((test) => (
              <li key={test.id} className="flex items-start gap-3 rounded-lg border p-3">
                {test.method === "CMT" && Object.keys(test.quarters ?? {}).some((q) => test.quarters[q as keyof typeof test.quarters]) ? (
                  <QuarterGrid test={test} />
                ) : null}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium">{formatDateOnly(test.tested_on)}</span>
                    <Badge variant="outline">{test.method}</Badge>
                    <Badge variant={test.positive ? "warning" : "success"}>
                      {test.positive ? t("udder.positive") : t("udder.negative")}
                    </Badge>
                  </div>
                  {test.positive_quarters?.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      {t("udder.positiveQuarters", { quarters: test.positive_quarters.join(", ") })}
                    </p>
                  )}
                  {test.scc != null && (
                    <p className="text-xs text-muted-foreground">
                      {t("udder.scc")}: <span className="font-medium text-foreground">{test.scc}</span>
                    </p>
                  )}
                  {test.notes && <p className="text-sm text-muted-foreground">{test.notes}</p>}
                </div>
                {perms.deleteHealth && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-9 shrink-0 px-0"
                    aria-label={t("udder.deleteAria")}
                    onClick={() => setDeleting(test)}
                  >
                    <Trash2 />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("udder.deleteTitle")}
        description={t("udder.deleteDescription")}
        destructive
        loading={del.isPending}
        onConfirm={() => deleting && del.mutateAsync(deleting.id)}
      />
    </div>
  );
}
