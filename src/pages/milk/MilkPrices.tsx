import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DollarSign, Pencil, Plus, Trash2, TrendingDown, TrendingUp } from "lucide-react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { deleteMilkPrice, listMilkPrices, updateMilkPrice } from "@/services/milkPrices";
import { listBuyers } from "@/services/buyers";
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
  const { data: buyersData } = useQuery({
    queryKey: ["buyers"],
    queryFn: () => listBuyers(),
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
    <Badge variant={state === "current" ? "default" : state === "scheduled" ? "outline" : "secondary"}>
      {t(`milk.priceState_${state}`)}
    </Badge>
  );

  const rowActions = (p: MilkPriceResponse) =>
    perms.manageCatalogs && (
      <div className="flex justify-end gap-1">
        <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={t("milk.editPrice")} onClick={() => openEdit(p)}>
          <Pencil className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-destructive hover:text-destructive"
          aria-label={t("milk.deletePrice")}
          onClick={() => setDeleting(p)}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="text-center sm:text-left">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground">{t("milk.pricesTitle")}</h2>
          <p className="text-muted-foreground text-sm">{t("milk.managePricesAndBuyers")}</p>
        </div>
        {perms.manageCatalogs && (
          <div className="flex flex-col sm:flex-row gap-2">
            <Button asChild className="w-full sm:w-auto">
              <Link to="/milk/prices/new">
                <Plus className="mr-2 h-4 w-4" />
                {t("milk.newPrice")}
              </Link>
            </Button>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link to="/buyers/new">
                <Plus className="mr-2 h-4 w-4" />
                {t("milk.newBuyer")}
              </Link>
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("milk.currentPriceLabel")}</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {currentPrice ? `${formatCurrency(parseFloat(currentPrice.price_per_l))}/L` : "-"}
            </div>
            {currentPrice && (
              <p className="text-xs text-muted-foreground">
                {buyerName(currentPrice.buyer_id)} · {t("milk.sinceDate", { date: formatDateOnly(currentPrice.date) })}
              </p>
            )}
            {previousPrice && priceChange !== 0 && (
              <div className={`flex items-center text-xs mt-1 ${priceChange > 0 ? "text-success" : "text-destructive"}`}>
                {priceChange > 0 ? <TrendingUp className="mr-1 h-3 w-3" /> : <TrendingDown className="mr-1 h-3 w-3" />}
                {t("milk.vsPreviousPrice", { amount: formatCurrency(Math.abs(priceChange)) })}
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t("milk.activeBuyers")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{buyers.filter((b) => b.is_active !== false).length}</div>
            <p className="text-xs text-muted-foreground">{t("milk.buyersTotal", { count: buyers.length })}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("milk.priceHistoryLabel")}</CardTitle>
        </CardHeader>
        <CardContent>
          {sortedPrices.length === 0 ? (
            <p className="text-center text-muted-foreground py-6">{t("milk.noPrices")}</p>
          ) : (
            <>
              <div className="hidden md:block overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("milk.dateLabel")}</TableHead>
                      <TableHead>{t("milk.buyerLabel")}</TableHead>
                      <TableHead>{t("milk.pricePerLiterLabel")}</TableHead>
                      <TableHead>{t("milk.statusLabel")}</TableHead>
                      {perms.manageCatalogs && <TableHead className="w-24" />}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedPrices.map((price) => (
                      <TableRow key={price.id}>
                        <TableCell>{formatDateOnly(price.date)}</TableCell>
                        <TableCell>{buyerName(price.buyer_id)}</TableCell>
                        <TableCell className="font-medium">{formatCurrency(parseFloat(price.price_per_l))}</TableCell>
                        <TableCell>{stateBadge(stateOf(price))}</TableCell>
                        {perms.manageCatalogs && <TableCell>{rowActions(price)}</TableCell>}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="md:hidden space-y-3">
                {sortedPrices.map((price) => (
                  <div key={price.id} className="border border-border rounded-lg p-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{formatCurrency(parseFloat(price.price_per_l))}/L</span>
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

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("milk.buyersLabel")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {buyers.length === 0 ? (
            <p className="text-center text-muted-foreground py-6">{t("milk.noBuyers")}</p>
          ) : (
            buyers.map((buyer) => (
              <div key={buyer.id} className="flex items-center justify-between gap-3 border border-border rounded-lg px-3 py-2">
                <div className="min-w-0">
                  <p className="font-medium truncate">{buyer.name}</p>
                  {buyer.contact && <p className="text-xs text-muted-foreground truncate">{buyer.contact}</p>}
                </div>
                <Badge variant={buyer.is_active !== false ? "default" : "secondary"}>
                  {buyer.is_active !== false ? t("milk.active") : t("common.inactive")}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("milk.editPrice")}</DialogTitle>
            <DialogDescription>{editing ? buyerName(editing.buyer_id) : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-price-date">{t("milk.dateLabel")}</Label>
              <Input id="edit-price-date" type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-price-value">{t("milk.pricePerLiterLabel")}</Label>
              <Input
                id="edit-price-value"
                type="text"
                inputMode="decimal"
                value={editPrice}
                onChange={(e) => setEditPrice(e.target.value)}
                aria-invalid={!!editPrice && editInvalid}
              />
              {!!editPrice && editInvalid && <p className="text-xs text-destructive">{t("milk.invalidPrice")}</p>}
            </div>
          </div>
          <DialogFooter className="gap-2">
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
