import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import TablePagination from "@/components/ui/table-pagination";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterBar } from "@/components/ui/page";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/use-toast";
import {
  listHealthProtocols,
  listProtocolsDue,
  type HealthProtocol,
  type ProtocolDueItem,
  type ProtocolDueStatus,
} from "@/services/healthProtocols";
import { createHealthRecordsBulk } from "@/services/healthRecords";
import { formatDateOnly } from "@/utils/format";
import { toLocalOffsetISO } from "@/utils/dateUtils";
import { getApiErrorMessage } from "@/utils/errors";
import { invalidateProtocolQueries } from "@/lib/queryInvalidation";
import { cn } from "@/lib/utils";

const STATUS_VARIANT: Record<ProtocolDueStatus, "destructive" | "warning" | "muted"> = {
  OVERDUE: "destructive",
  DUE: "warning",
  UPCOMING: "muted",
};

const keyOf = (i: ProtocolDueItem) => `${i.protocol_id}:${i.animal.id}`;

/**
 * "Por aplicar": animals due for a protocol, computed live by the API. One
 * click applies it (a health record with protocol_id, dated now); several can
 * be selected and applied together, one bulk call per protocol.
 */
export default function ProtocolsDuePanel() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const perms = usePermissions();
  const queryClient = useQueryClient();
  const [within, setWithin] = useState("7");
  const [protocolId, setProtocolId] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<ProtocolDueItem[] | null>(null);

  const { data: protocols = [] } = useQuery({
    queryKey: ["health-protocols", "list", false],
    queryFn: () => listHealthProtocols(false),
  });
  const byId = useMemo(() => new Map(protocols.map((p) => [p.id, p])), [protocols]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["health-protocols", "due", within, protocolId],
    queryFn: () =>
      listProtocolsDue({ within_days: Number(within), protocol_id: protocolId === "all" ? undefined : protocolId }),
  });
  const items = data?.items ?? [];
  // One page at a time; "select all" still covers every item due
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const pageItems = items.slice(page * pageSize, (page + 1) * pageSize);

  const apply = useMutation({
    mutationFn: async (list: ProtocolDueItem[]) => {
      const groups = new Map<string, ProtocolDueItem[]>();
      for (const i of list) groups.set(i.protocol_id, [...(groups.get(i.protocol_id) ?? []), i]);
      const now = toLocalOffsetISO(new Date());
      let created = 0;
      for (const [pid, group] of groups) {
        const p: HealthProtocol | undefined = byId.get(pid);
        const first = group[0];
        const product = first.product ?? p?.product ?? first.protocol_name;
        const res = await createHealthRecordsBulk({
          event_type: first.event_type,
          occurred_at: now,
          vaccine_name: first.event_type === "VACCINATION" ? product : null,
          medication: first.event_type === "TREATMENT" ? product : null,
          withdrawal_days: p?.withdrawal_days ?? null,
          notes: first.event_type === "VACCINATION" || first.event_type === "TREATMENT" ? null : product,
          protocol_id: pid,
          animal_ids: group.map((i) => i.animal.id),
        });
        created += res.created;
      }
      return created;
    },
    onSuccess: (created) => {
      void invalidateProtocolQueries(queryClient);
      toast({ title: t("protocols.applied", { count: created }) });
      setSelected([]);
      setConfirming(null);
    },
    onError: (e) => toast({ variant: "destructive", title: t("protocols.applyError"), description: getApiErrorMessage(e, t("protocols.applyError")) }),
  });

  const toggle = (k: string) => setSelected((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));
  const allSelected = items.length > 0 && items.every((i) => selected.includes(keyOf(i)));
  const selectedItems = items.filter((i) => selected.includes(keyOf(i)));

  const dueText = (i: ProtocolDueItem) =>
    i.days_until === 0
      ? t("protocols.dueToday")
      : i.days_until > 0
        ? t("protocols.dueIn", { count: i.days_until })
        : t("protocols.overdueBy", { count: -i.days_until });

  const confirmName =
    confirming && new Set(confirming.map((i) => i.protocol_id)).size === 1 ? confirming[0].protocol_name : t("protocols.title");
  const confirmWithdrawal =
    confirming && confirming.length > 0 ? byId.get(confirming[0].protocol_id)?.withdrawal_days ?? 0 : 0;

  return (
    <div className="space-y-4">
      <FilterBar>
        <Select value={within} onValueChange={(v) => { setWithin(v); setSelected([]); setPage(0); }}>
          <SelectTrigger size="sm" className="sm:w-44" aria-label={t("protocols.withinDays")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">{t("protocols.withinToday")}</SelectItem>
            <SelectItem value="7">{t("protocols.within7")}</SelectItem>
            <SelectItem value="30">{t("protocols.within30")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={protocolId} onValueChange={(v) => { setProtocolId(v); setSelected([]); setPage(0); }}>
          <SelectTrigger size="sm" className="sm:w-56" aria-label={t("protocols.allProtocols")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("protocols.allProtocols")}</SelectItem>
            {protocols.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {perms.writeHealth && items.length > 0 && (
          <Button
            className="sm:ml-auto"
            size="sm"
            disabled={apply.isPending}
            onClick={() => setConfirming(selectedItems.length ? selectedItems : items)}
          >
            {selectedItems.length
              ? t("protocols.applySelected", { count: selectedItems.length })
              : t("protocols.applyAll", { count: items.length })}
          </Button>
        )}
      </FilterBar>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : error ? (
        <EmptyState
          size="sm"
          icon={AlertTriangle}
          title={getApiErrorMessage(error, t("protocols.loadError"))}
          action={
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw />
              {t("common.retry")}
            </Button>
          }
        />
      ) : items.length === 0 ? (
        <EmptyState size="sm" icon={CheckCircle2} title={t("protocols.noneDue")} description={t("protocols.noneDueHint")} />
      ) : (
        <div className="rounded-lg border">
          {perms.writeHealth && (
            <label className="flex items-center gap-3 border-b px-3 py-2 text-sm text-muted-foreground">
              <Checkbox
                checked={allSelected}
                onCheckedChange={() => setSelected(allSelected ? [] : items.map(keyOf))}
                aria-label={t("protocols.selectAll")}
              />
              {t("protocols.selectAll")}
            </label>
          )}
          <ul className="divide-y">
            {pageItems.map((i) => {
              const k = keyOf(i);
              return (
                <li key={k} className="flex items-center gap-3 px-3 py-2.5">
                  {perms.writeHealth && (
                    <Checkbox
                      checked={selected.includes(k)}
                      onCheckedChange={() => toggle(k)}
                      aria-label={`${i.animal.tag} · ${i.protocol_name}`}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <Link to={`/animals/${i.animal.id}?tab=health`} className="font-medium hover:underline">
                        {i.animal.tag}
                        {i.animal.name ? ` · ${i.animal.name}` : ""}
                      </Link>
                      <Badge variant={STATUS_VARIANT[i.status]}>
                        {t(`protocols.status.${i.status}`)}
                      </Badge>
                    </div>
                    <p className="truncate text-sm">{i.protocol_name}</p>
                    <p className={cn("text-xs", i.status === "OVERDUE" ? "text-destructive" : "text-muted-foreground")}>
                      {formatDateOnly(i.due_date)} · {dueText(i)} ·{" "}
                      {i.first_time ? t("protocols.firstTime") : t("protocols.lastApplied", { date: formatDateOnly(i.last_applied_on) })}
                    </p>
                  </div>
                  {perms.writeHealth && (
                    <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center">
                      <Button size="sm" disabled={apply.isPending} onClick={() => apply.mutate([i])}>
                        {t("protocols.apply")}
                      </Button>
                      <Link
                        to={`/health/bulk?protocol=${i.protocol_id}&animals=${i.animal.id}`}
                        className="text-xs text-muted-foreground underline-offset-2 hover:underline"
                      >
                        {t("protocols.openForm")}
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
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

      <ConfirmDialog
        open={!!confirming}
        onOpenChange={(o) => !o && setConfirming(null)}
        title={t("protocols.applyConfirmTitle", { name: confirmName })}
        description={
          <>
            {t("protocols.applyConfirmDescription", { count: confirming?.length ?? 0 })}
            {confirmWithdrawal ? <> {t("protocols.applyWithdrawal", { days: confirmWithdrawal })}</> : null}
          </>
        }
        confirmLabel={t("protocols.apply")}
        loading={apply.isPending}
        onConfirm={() => confirming && apply.mutateAsync(confirming)}
      />
    </div>
  );
}
