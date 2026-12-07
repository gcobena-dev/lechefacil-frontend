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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DollarSign, Pencil, Plus, Store, Trash2 } from "lucide-react";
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
  const buyers = buyersData ?? [];
  const buyerName = (id?: string | null) =>
    id ? buyers.find((b) => b.id === id)?.name ?? t("milk.unknownBuyer") : t("milk.allBuyers");

  const today = getTodayLocalDateString();

  // Newest first. Per buyer, the price in force is the latest one dated today
  // or earlier; later dates are scheduled, not current.
  const { sortedPrices, stateOf } = useMemo(() => {
    const prices = [...(pricesData ?? [])].sort((a, b) => b.date.localeCompare(a.date));
    const currentByBuyer = new Map<string, string>();
    for (const p of prices) {
      const key = p.buyer_id ?? "";
      if (p.date <= today && !currentByBuyer.has(key)) currentByBuyer.set(key, p.id);
    }
    const stateOf = (p: MilkPriceResponse): PriceState =>
      p.date > today ? "scheduled" : currentByBuyer.get(p.buyer_id ?? "") === p.id ? "current" : "historical";
    return { sortedPrices: prices, stateOf };
  }, [pricesData, today]);

  const inForce = sortedPrices.filter((p) => stateOf(p) === "current");
  const currentPrice = inForce[0];
  const previousPrice = currentPrice
    ? sortedPrices.find((p) => p.date < currentPrice.date && (p.buyer_id ?? "") === (currentPrice.buyer_id ?? ""))
    : undefined;
  const priceChange =
    currentPrice && previousPrice ? parseFloat(currentPrice.price_per_l) - parseFloat(previousPrice.price_per_l) : 0;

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

      <div className="grid gap-4 sm:grid-cols-2">
        <StatCard
          label={t("milk.currentPriceLabel")}
          value={currentPrice ? formatCurrency(parseFloat(currentPrice.price_per_l)) : "-"}
          unit={currentPrice ? "/L" : undefined}
          icon={DollarSign}
          trend={previousPrice && priceChange !== 0 ? (priceChange > 0 ? "up" : "down") : undefined}
          trendValue={
            previousPrice && priceChange !== 0
              ? `${priceChange > 0 ? "+" : "-"}${formatCurrency(Math.abs(priceChange))}`
              : undefined
          }
          hint={
            currentPrice
              ? `${buyerName(currentPrice.buyer_id)} · ${t("milk.sinceDate", { date: formatDateOnly(currentPrice.date) })}`
              : undefined
          }
        />
        <StatCard
          label={t("milk.activeBuyers")}
          value={buyers.filter((b) => b.is_active !== false).length}
          icon={Store}
          hint={t("milk.buyersTotal", { count: buyers.length })}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("milk.priceHistoryLabel")}</CardTitle>
        </CardHeader>
        <CardContent>
          {sortedPrices.length === 0 ? (
            <EmptyState size="sm" icon={DollarSign} title={t("milk.noPrices")} />
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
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
                    {sortedPrices.map((price) => (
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
              <div className="md:hidden space-y-3">
                {sortedPrices.map((price) => (
                  <div key={price.id} className="flex items-center gap-3 rounded-lg border border-border p-3">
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
                  </div>
                ))}
              </div>
            </>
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
