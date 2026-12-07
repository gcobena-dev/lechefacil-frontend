import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import ReportDateRange, { quickRange, type DateRange } from "@/components/reports/ReportDateRange";
import FarmCostDialog from "./FarmCostDialog";
import { useTranslation } from "@/hooks/useTranslation";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { getLots } from "@/services/lots";
import {
  COST_CATEGORIES,
  deleteFarmCost,
  listFarmCosts,
  type CostCategory,
  type FarmCost,
} from "@/services/farmCosts";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { cn } from "@/lib/utils";

const PAGE = 50;
const ALL_LOTS = "__all__";

export const CATEGORY_TONE: Record<CostCategory, string> = {
  ALIMENTO: "border-chart-1/40 text-chart-1",
  VETERINARIO: "border-chart-5/40 text-chart-5",
  MANO_DE_OBRA: "border-chart-3/40 text-chart-3",
  OTRO: "border-muted-foreground/40 text-muted-foreground",
};

/** List, filter, add, edit and delete the farm's costs (ADMIN, MANAGER). */
export default function FarmCostsManager() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const formatCurrency = useFormatCurrency();
  const [range, setRange] = useState<DateRange>(() => quickRange("lastMonth"));
  const [categories, setCategories] = useState<CostCategory[]>([]);
  const [lotId, setLotId] = useState(ALL_LOTS);
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<FarmCost | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState<FarmCost | null>(null);

  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
    staleTime: 5 * 60 * 1000,
  });

  const filters = {
    ...range,
    category: categories,
    lot_id: lotId === ALL_LOTS ? undefined : lotId,
  };
  const { data, isLoading, error } = useQuery({
    queryKey: ["farm-costs", filters, page],
    queryFn: () => listFarmCosts({ ...filters, limit: PAGE, offset: page * PAGE }),
    placeholderData: keepPreviousData,
  });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const toggleCategory = (c: CostCategory) => {
    setPage(0);
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  const openNew = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const handleDelete = async () => {
    try {
      await deleteFarmCost(deleting!.id);
      await qc.invalidateQueries({ queryKey: ["farm-costs"] });
      qc.invalidateQueries({ queryKey: ["reports", "margin"] });
      toast.success(t("costs.deleted"));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("costs.deleteError")));
      throw err;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <ReportDateRange
          value={range}
          onChange={(r) => {
            setRange(r);
            setPage(0);
          }}
        />
        <Button onClick={openNew} className="self-start">
          <Plus className="mr-1.5 h-4 w-4" />
          {t("costs.add")}
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="space-y-1.5 min-w-0">
          <Label className="text-xs text-muted-foreground">{t("costs.category")}</Label>
          <div className="flex flex-wrap gap-1.5">
            {COST_CATEGORIES.map((c) => (
              <Button
                key={c}
                type="button"
                size="sm"
                variant={categories.includes(c) ? "default" : "outline"}
                className="h-8"
                aria-pressed={categories.includes(c)}
                onClick={() => toggleCategory(c)}
              >
                {t(`costs.cat.${c}`)}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5 sm:w-56">
          <Label htmlFor="costs-lot-filter" className="text-xs text-muted-foreground">
            {t("costs.lot")}
          </Label>
          <Select
            value={lotId}
            onValueChange={(v) => {
              setLotId(v);
              setPage(0);
            }}
          >
            <SelectTrigger id="costs-lot-filter" className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_LOTS}>{t("costs.allLots")}</SelectItem>
              {lots.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-baseline justify-between gap-2 p-4">
          <span className="text-sm text-muted-foreground">{t("costs.totalInRange", { count: total })}</span>
          <span className="text-2xl font-bold tabular-nums" data-testid="costs-total">
            {formatCurrency(Number(data?.total_amount ?? 0))}
          </span>
        </CardContent>
      </Card>

      {error ? (
        <p className="text-sm text-destructive">{getApiErrorMessage(error, t("costs.loadError"))}</p>
      ) : isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : items.length === 0 ? (
        <div className="rounded-md border border-dashed py-10 text-center text-muted-foreground">
          <Receipt className="mx-auto mb-3 h-10 w-10 opacity-50" />
          <p className="text-sm">{t("costs.empty")}</p>
        </div>
      ) : (
        <ul className="divide-y rounded-md border" data-testid="costs-list">
          {items.map((c) => (
            <li key={c.id} className="flex items-start gap-3 p-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">{formatDateOnly(c.date)}</span>
                  <Badge variant="outline" className={cn("text-xs", CATEGORY_TONE[c.category])}>
                    {t(`costs.cat.${c.category}`)}
                  </Badge>
                  {c.lot_name && (
                    <Badge variant="secondary" className="text-xs">
                      {c.lot_name}
                    </Badge>
                  )}
                </div>
                {c.description && <p className="text-sm text-muted-foreground wrap-break-word">{c.description}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="font-semibold tabular-nums">{formatCurrency(Number(c.amount))}</span>
                <div className="flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={t("common.edit")}
                    onClick={() => {
                      setEditing(c);
                      setDialogOpen(true);
                    }}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      aria-label={t("common.delete")}
                      onClick={() => setDeleting(c)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {total > PAGE && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="text-muted-foreground">
            {t("common.showingRange", { from: page * PAGE + 1, to: Math.min(total, (page + 1) * PAGE), total })}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              {t("common.previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={(page + 1) * PAGE >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              {t("common.next")}
            </Button>
          </div>
        </div>
      )}

      <FarmCostDialog open={dialogOpen} onOpenChange={setDialogOpen} cost={editing} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        destructive
        title={t("costs.deleteTitle")}
        description={
          deleting
            ? t("costs.deleteDescription", {
                category: t(`costs.cat.${deleting.category}`).toLowerCase(),
                amount: formatCurrency(Number(deleting.amount)),
                date: formatDateOnly(deleting.date),
              })
            : undefined
        }
        confirmLabel={t("common.delete")}
        onConfirm={handleDelete}
      />
    </div>
  );
}
