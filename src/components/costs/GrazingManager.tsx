import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Fence, Info, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { deleteGrazingContract, listGrazingContracts, type GrazingContract } from "@/services/grazing";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import GrazingContractDialog from "./GrazingContractDialog";
import GrazingAnimalsDialog from "./GrazingAnimalsDialog";

/** Potreraje: per-head pastures and leased plots, with what each costs this month. */
export default function GrazingManager() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const formatCurrency = useFormatCurrency();
  const [editing, setEditing] = useState<GrazingContract | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [animalsOf, setAnimalsOf] = useState<GrazingContract | null>(null);
  const [deleting, setDeleting] = useState<GrazingContract | null>(null);

  const { data: contracts = [], isLoading, error } = useQuery({
    queryKey: ["grazing", "contracts"],
    queryFn: listGrazingContracts,
  });

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const handleDelete = async () => {
    if (!deleting) return;
    try {
      await deleteGrazingContract(deleting.id);
      qc.invalidateQueries({ queryKey: ["grazing"] });
      qc.invalidateQueries({ queryKey: ["reports", "margin"] });
      toast.success(t("costs.grazing.deleted"));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("costs.grazing.deleteError")));
    } finally {
      setDeleting(null);
    }
  };

  const period = (c: GrazingContract) =>
    c.end_date
      ? t("costs.grazing.period", { from: formatDateOnly(c.start_date), to: formatDateOnly(c.end_date) })
      : t("costs.grazing.periodOpen", { from: formatDateOnly(c.start_date) });

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2 rounded-lg border border-info/20 bg-info/10 p-3 text-sm sm:max-w-2xl">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
          <p className="leading-relaxed">{t("costs.grazing.explain")}</p>
        </div>
        <Button className="shrink-0 self-start" onClick={openNew}>
          <Plus />
          {t("costs.grazing.add")}
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(error, t("costs.grazing.loadError"))}</p>
      ) : isLoading ? (
        <Skeleton className="h-32 w-full" />
      ) : contracts.length === 0 ? (
        <EmptyState
          size="sm"
          icon={Fence}
          title={t("costs.grazing.empty")}
          className="rounded-lg border border-dashed"
          action={
            <Button size="sm" onClick={openNew}>
              <Plus />
              {t("costs.grazing.add")}
            </Button>
          }
        />
      ) : (
        <ul className="divide-y rounded-lg border" data-testid="grazing-list">
          {contracts.map((c) => (
            <li key={c.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{c.name}</span>
                  <Badge variant="outline" className="text-xs">
                    {t(`costs.grazing.kind.${c.kind}`)}
                  </Badge>
                  {!c.active && (
                    <Badge variant="muted" className="text-xs">
                      {t("costs.grazing.ended")}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {period(c)}
                  {" · "}
                  {c.kind === "PER_HEAD"
                    ? t("costs.grazing.perHead", { amount: formatCurrency(Number(c.rate_per_head)) })
                    : t("costs.grazing.monthlyLease", { amount: formatCurrency(Number(c.monthly_lease)) })}
                </p>
                {c.kind === "PER_HEAD" && (
                  <p className="text-sm">{t("costs.grazing.heads", { count: c.heads_today })}</p>
                )}
                {c.notes && <p className="text-sm text-muted-foreground wrap-break-word">{c.notes}</p>}
              </div>
              <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                <div className="text-left sm:text-right">
                  <p className="text-xs text-muted-foreground">{t("costs.grazing.thisMonth")}</p>
                  <p className="font-semibold tabular-nums">{formatCurrency(Number(c.cost_this_month))}</p>
                </div>
                <div className="flex items-center">
                  {c.kind === "PER_HEAD" && (
                    <Button variant="outline" size="sm" className="mr-1" onClick={() => setAnimalsOf(c)}>
                      <Users />
                      {t("costs.grazing.animals")}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("common.edit")}
                    onClick={() => {
                      setEditing(c);
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    aria-label={t("common.delete")}
                    onClick={() => setDeleting(c)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {dialogOpen && <GrazingContractDialog open onOpenChange={setDialogOpen} contract={editing} />}
      {animalsOf && (
        <GrazingAnimalsDialog
          contract={contracts.find((c) => c.id === animalsOf.id) ?? animalsOf}
          onClose={() => setAnimalsOf(null)}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={t("costs.grazing.deleteTitle")}
        description={deleting ? t("costs.grazing.deleteDescription", { name: deleting.name }) : undefined}
        confirmLabel={t("common.delete")}
        onConfirm={handleDelete}
      />
    </div>
  );
}
