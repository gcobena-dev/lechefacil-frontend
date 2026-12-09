import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { DateInput } from "@/components/ui/date-input";
import { Field } from "@/components/ui/field";
import { SectionHeader } from "@/components/ui/page";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import TablePagination from "@/components/ui/table-pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DollarSign, Pencil, Plus, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { deleteMilkPrice, listMilkPrices, updateMilkPrice } from "@/services/milkPrices";
import { listBuyers } from "@/services/buyers";
import BuyersCard from "@/components/milk/BuyersCard";
import type { MilkPriceResponse } from "@/services/types";
import { useFormatCurrency } from "@/hooks/useFormatCurrency";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useToast } from "@/hooks/use-toast";
import { formatDateOnly, parseDecimal } from "@/utils/format";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { getApiErrorMessage } from "@/utils/errors";

type PriceState = "current" | "scheduled" | "historical";

export default function MilkPrices() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const formatCurrency = useFormatCurrency();
  const perms = usePermissions();

  const [editing, setEditing] = useState<MilkPriceResponse | null>(null);
  const [editDate, setEditDate] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [deleting, setDeleting] = useState<MilkPriceResponse | null>(null);

  const { data: pricesData } = useQuery({
    queryKey: ["milk-prices"],
    queryFn: () => listMilkPrices(),
  });
  // Inactive buyers too: old prices still name them, and the card manages them.
  const { data: buyersData } = useQuery({
    queryKey: ["buyers", "all"],
    queryFn: () => listBuyers(true),
  });
  const buyers = useMemo(() => buyersData ?? [], [buyersData]);
  const buyerName = (id?: string | null) =>
    id ? buyers.find((b) => b.id === id)?.name ?? t("milk.unknownBuyer") : t("milk.allBuyers");

  const today = getTodayLocalDateString();

  // Newest first. Per buyer, the price in force is the latest one dated today
  // or earlier; later dates are scheduled, not current.
  const { sortedPrices, stateOf } = useMemo(() => {
    const prices = [...(pricesData ?? [])].sort((a, b) => b.date.localeCompare(a.date));
    const inactive = new Set(buyers.filter((b) => b.is_active === false).map((b) => b.id));
    const currentByBuyer = new Map<string, string>();
    for (const p of prices) {
      const key = p.buyer_id ?? "";
      if (p.date <= today && !currentByBuyer.has(key) && !inactive.has(key)) currentByBuyer.set(key, p.id);
    }
    const stateOf = (p: MilkPriceResponse): PriceState =>
      p.date > today ? "scheduled" : currentByBuyer.get(p.buyer_id ?? "") === p.id ? "current" : "historical";
    return { sortedPrices: prices, stateOf };
  }, [pricesData, today, buyers]);

  // One card per buyer with a price in force, with the change against its previous price
  const inForce = sortedPrices
    .filter((p) => stateOf(p) === "current")
    .map((current) => {
      const previous = sortedPrices.find(
        (p) => p.date < current.date && (p.buyer_id ?? "") === (current.buyer_id ?? ""),
      );
      const change = previous ? parseFloat(current.price_per_l) - parseFloat(previous.price_per_l) : 0;
      return { current, change };
    });

  // History: one buyer at a time when asked, and the latest rows unless expanded
  const [historyBuyer, setHistoryBuyer] = useState("all");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const historyAll = sortedPrices.filter((p) => historyBuyer === "all" || (p.buyer_id ?? "") === historyBuyer);
  const history = historyAll.slice(page * pageSize, (page + 1) * pageSize);
  const pricedBuyerIds = [...new Set(sortedPrices.map((p) => p.buyer_id ?? ""))];

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["milk-prices"] });
    // Amounts shown everywhere are computed from these prices
    void queryClient.invalidateQueries({ queryKey: ["tenant", "settings"] });
    void queryClient.invalidateQueries({ queryKey: ["tenant-settings"] });
  };

  const updateMutation = useMutation({
    mutationFn: () =>
      updateMilkPrice(editing!.id, { date: editDate, price_per_l: String(parseDecimal(editPrice)) }),
    onSuccess: () => {
      toast({ title: t("milk.priceUpdated") });
      setEditing(null);
      invalidate();
    },
    onError: (err) =>
      toast({ title: t("milk.couldNotUpdatePrice"), description: getApiErrorMessage(err, t("common.errorOccurred")), variant: "destructive" }),
  });

  const handleDelete = async () => {
    try {
      await deleteMilkPrice(deleting!.id);
      toast({ title: t("milk.priceDeleted") });
      invalidate();
    } catch (err) {
      toast({ title: t("milk.couldNotDeletePrice"), description: getApiErrorMessage(err, t("common.errorOccurred")), variant: "destructive" });
      throw err;
    }
  };

  const openEdit = (p: MilkPriceResponse) => {
    setEditing(p);
    setEditDate(p.date);
    setEditPrice(String(parseFloat(p.price_per_l)));
  };

  const editPriceValue = parseDecimal(editPrice);
  const editInvalid = !editDate || !Number.isFinite(editPriceValue) || editPriceValue <= 0;

  const stateBadge = (state: PriceState) => (
    <Badge variant={state === "current" ? "success" : state === "scheduled" ? "info" : "muted"}>
      {t(`milk.priceState_${state}`)}
    </Badge>
  );

  const rowActions = (p: MilkPriceResponse) =>
    perms.manageCatalogs && (
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="icon-sm"  aria-label={t("milk.editPrice")} onClick={() => openEdit(p)}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-destructive hover:text-destructive"
          aria-label={t("milk.deletePrice")}
          onClick={() => setDeleting(p)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    );

  return (
    <div className="space-y-6">
      <SectionHeader
        title={t("milk.pricesTitle")}
        description={t("milk.managePricesAndBuyers")}
        actions={
          perms.manageCatalogs && (
            <>
              <Button asChild variant="outline" className="flex-1 sm:flex-none">
                <Link to="/buyers/new">
                  <Plus />
                  {t("milk.newBuyer")}
                </Link>
              </Button>
              <Button asChild className="flex-1 sm:flex-none">
                <Link to="/milk/prices/new">
                  <Plus />
                  {t("milk.newPrice")}
                </Link>
              </Button>
            </>
          )
        }
      />

      {inForce.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {inForce.map(({ current, change }) => (
            <StatCard
              key={current.id}
              label={buyerName(current.buyer_id)}
              value={formatCurrency(parseFloat(current.price_per_l))}
              unit="/L"
              icon={DollarSign}
              trend={change !== 0 ? (change > 0 ? "up" : "down") : undefined}
              trendValue={change !== 0 ? `${change > 0 ? "+" : "-"}${formatCurrency(Math.abs(change))}` : undefined}
              hint={t("milk.sinceDate", { date: formatDateOnly(current.date) })}
            />
          ))}
        </div>
      )}

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle>{t("milk.priceHistoryLabel")}</CardTitle>
          {pricedBuyerIds.length > 1 && (
            <Select
              value={historyBuyer}
              onValueChange={(v) => {
                setHistoryBuyer(v);
                setPage(0);
              }}
            >
              <SelectTrigger size="sm" className="w-full sm:w-56" aria-label={t("milk.buyerLabel")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("milk.allBuyers")}</SelectItem>
                {pricedBuyerIds.map((id) => (
                  <SelectItem key={id || "none"} value={id}>
                    {buyerName(id || null)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardHeader>
        <CardContent>
          {sortedPrices.length === 0 ? (
            <EmptyState size="sm" icon={DollarSign} title={t("milk.noPrices")} />
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("milk.dateLabel")}</TableHead>
                      <TableHead>{t("milk.buyerLabel")}</TableHead>
                      <TableHead className="text-right">{t("milk.pricePerLiterLabel")}</TableHead>
                      <TableHead>{t("milk.statusLabel")}</TableHead>
                      {perms.manageCatalogs && <TableHead className="w-24" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {history.map((price) => (
                      <TableRow key={price.id}>
                        <TableCell>{formatDateOnly(price.date)}</TableCell>
                        <TableCell>{buyerName(price.buyer_id)}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{formatCurrency(parseFloat(price.price_per_l))}</TableCell>
                        <TableCell>{stateBadge(stateOf(price))}</TableCell>
                        {perms.manageCatalogs && <TableCell>{rowActions(price)}</TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ul className="divide-y md:hidden">
                {history.map((price) => (
                  <li key={price.id} className="flex items-center gap-3 px-3 py-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums">{formatCurrency(parseFloat(price.price_per_l))}/L</span>
                        {stateBadge(stateOf(price))}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {formatDateOnly(price.date)} · {buyerName(price.buyer_id)}
                      </p>
                    </div>
                    {rowActions(price)}
                  </li>
                ))}
              </ul>
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={historyAll.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <BuyersCard buyers={buyers} canManage={perms.manageCatalogs} />

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("milk.editPrice")}</DialogTitle>
            <DialogDescription>{editing ? buyerName(editing.buyer_id) : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field label={t("milk.dateLabel")} htmlFor="edit-price-date">
              <DateInput id="edit-price-date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
            </Field>
            <Field
              label={t("milk.pricePerLiterLabel")}
              htmlFor="edit-price-value"
              error={!!editPrice && editInvalid ? t("milk.invalidPrice") : undefined}
            >
              <Input
                id="edit-price-value"
                type="text"
                inputMode="decimal"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                aria-invalid={!!editPrice && editInvalid}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
            <Button onClick={() => updateMutation.mutate()} disabled={editInvalid || updateMutation.isPending}>
              {updateMutation.isPending ? t("milk.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={t("milk.deletePriceTitle")}
        description={
          deleting
            ? t("milk.deletePriceDescription", {
                price: formatCurrency(parseFloat(deleting.price_per_l)),
                date: formatDateOnly(deleting.date),
                buyer: buyerName(deleting.buyer_id),
              })
            : undefined
        }
        onConfirm={handleDelete}
      />
    </div>
  );
}
