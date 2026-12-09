import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { usePermissions } from "@/hooks/usePermissions";
import { useSemenStock, useDeleteSemenStock } from "@/hooks/useReproduction";
import { useToast } from "@/hooks/use-toast";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { formatDateOnly } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronLeft, ChevronRight, Package, Pencil, Plus } from "lucide-react";
import { Page, PageHeader } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";

export default function SemenInventory() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const perms = usePermissions();
  const { toast } = useToast();
  const deleteMutation = useDeleteSemenStock();
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const { data, isLoading } = useSemenStock({
    limit: pageSize,
    offset: page * pageSize,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize);

  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const handleDelete = (id: string) => setPendingDeleteId(id);
  const confirmDelete = async () => {
    try {
      await deleteMutation.mutateAsync(pendingDeleteId!);
      toast({ title: t("reproduction.stockDeleted") });
    } catch (err) {
      toast({
        title: t("common.error"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
      throw err;
    }
  };

  return (
    <Page>
      <PageHeader
        title={t("reproduction.semenStock")}
        back="/reproduction"
        backLabel={t("common.back")}
        actions={
          perms.manageSires && (
            <Button onClick={() => navigate("/reproduction/semen/new")}>
              <Plus />
              {t("reproduction.addStock")}
            </Button>
          )
        }
      />

      {isLoading ? (
        <Card>
          <div className="space-y-2 p-[var(--card-p)]">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        </Card>
      ) : items.length === 0 ? (
        <Card>
          <EmptyState
            size="sm"
            icon={Package}
            title={t("reproduction.noStock")}
            description={t("reproduction.addFirstStock")}
            action={
              perms.manageSires ? (
                <Button size="sm" onClick={() => navigate("/reproduction/semen/new")}>
                  <Plus />
                  {t("reproduction.addStock")}
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reproduction.sire")}</TableHead>
                  <TableHead>{t("reproduction.batchCode")}</TableHead>
                  <TableHead>{t("reproduction.tankId")}</TableHead>
                  <TableHead className="text-right">{t("reproduction.currentQuantity")}</TableHead>
                  <TableHead className="text-right">{t("reproduction.initialQuantity")}</TableHead>
                  <TableHead>{t("reproduction.supplier")}</TableHead>
                  <TableHead className="text-right">{t("reproduction.costPerStraw")}</TableHead>
                  <TableHead>{t("reproduction.purchaseDate")}</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((stock) => (
                  <TableRow
                    key={stock.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/reproduction/sires/${stock.sire_catalog_id}`)}
                  >
                    <TableCell>
                      <div className="flex flex-col leading-tight">
                        <span className="font-medium">{stock.sire_name || "-"}</span>
                        {stock.sire_code && (
                          <span className="text-xs text-muted-foreground">
                            {stock.sire_code}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{stock.batch_code || "-"}</TableCell>
                    <TableCell>{stock.tank_id || "-"}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={stock.current_quantity > 0 ? "success" : "destructive"} className="tabular-nums">
                        {stock.current_quantity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{stock.initial_quantity}</TableCell>
                    <TableCell>{stock.supplier || "-"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {stock.cost_per_straw
                        ? `${stock.cost_per_straw} ${stock.currency}`
                        : "-"}
                    </TableCell>
                    <TableCell>
                      {stock.purchase_date
                        ? formatDateOnly(stock.purchase_date)
                        : "-"}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {perms.manageSires && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/reproduction/semen/${stock.id}/edit`);
                            }}
                            aria-label={t("common.edit")}
                          >
                            {t("reproduction.edit")}
                          </Button>
                        )}
                        {perms.deleteSires && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(stock.id);
                            }}
                          >
                            {t("reproduction.delete")}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((stock) => (
              <Card
                key={stock.id}
                className="cursor-pointer active:bg-muted/50"
                onClick={() => navigate(`/reproduction/sires/${stock.sire_catalog_id}`)}
              >
                <CardContent className="pt-[var(--card-p)]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="font-semibold">
                        {stock.sire_name || t("reproduction.sire")}
                        {stock.sire_code && (
                          <span className="ml-1 text-xs font-normal text-muted-foreground">
                            ({stock.sire_code})
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {t("reproduction.batchCode")}: {stock.batch_code || "-"}
                      </p>
                      {stock.supplier && (
                        <p className="text-sm text-muted-foreground">{stock.supplier}</p>
                      )}
                      {stock.tank_id && (
                        <p className="text-xs text-muted-foreground">
                          {t("reproduction.tankId")}: {stock.tank_id}
                        </p>
                      )}
                      {stock.cost_per_straw && (
                        <p className="text-xs text-muted-foreground">
                          {stock.cost_per_straw} {stock.currency}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Badge variant={stock.current_quantity > 0 ? "success" : "destructive"} className="tabular-nums">
                        {stock.current_quantity} / {stock.initial_quantity}
                      </Badge>
                      {perms.manageSires && (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/reproduction/semen/${stock.id}/edit`);
                          }}
                          aria-label={t("common.edit")}
                        >
                          <Pencil />
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)} aria-label={t("common.previous")}>
                <ChevronLeft />
              </Button>
              <span className="text-sm tabular-nums text-muted-foreground">
                {page + 1} / {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page>= totalPages - 1} onClick={() => setPage(p => p + 1)} aria-label={t("common.next")}>
                <ChevronRight />
              </Button>
            </div>
          )}
        </>
      )}
      <ConfirmDialog
        open={!!pendingDeleteId}
        onOpenChange={(o) => !o && setPendingDeleteId(null)}
        title={t("reproduction.deleteStockTitle")}
        description={t("reproduction.confirmDeleteStock")}
        onConfirm={confirmDelete}
      />
    </Page>
  );
}
