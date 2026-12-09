import { useState } from "react";
import { useStickyState } from "@/hooks/useStickyState";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/hooks/useTranslation";
import { useIsAdmin } from "@/hooks/useAuth";
import { usePermissions } from "@/hooks/usePermissions";
import { useInseminations, useSires, useDeleteInsemination } from "@/hooks/useReproduction";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import { Page, PageHeader, FilterBar } from "@/components/ui/page";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import TablePagination from "@/components/ui/table-pagination";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { getApiErrorMessage } from "@/utils/errors";
import { formatDateOnly } from "@/utils/format";
import { ArrowUpDown, ChevronDown, ChevronUp, Pencil, Plus, Syringe, Trash2 } from "lucide-react";
import { PregnancyCheckDialog } from "@/components/reproduction/PregnancyCheckDialog";
import EditInseminationDialog from "@/components/reproduction/EditInseminationDialog";
import type { InseminationResponse } from "@/services/inseminations";

const STATUS_VARIANTS: Record<string, "info" | "success" | "warning" | "destructive" | "muted"> = {
  PENDING: "info",
  CONFIRMED: "success",
  OPEN: "warning",
  LOST: "destructive",
};

export default function InseminationsList() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Se conserva al salir a una ficha y volver; ver useStickyState.
  const [statusFilter, setStatusFilter] = useStickyState<string>(
    "prefs:inseminations:status",
    "all"
  );
  const [sireFilter, setSireFilter] = useStickyState<string>(
    "prefs:inseminations:sire",
    "all"
  );
  const [dateFrom, setDateFrom] = useStickyState<string>("prefs:inseminations:from", "");
  const [dateTo, setDateTo] = useStickyState<string>("prefs:inseminations:to", "");
  const [page, setPage] = useStickyState("prefs:inseminations:page", 0);
  const [pageSize, setPageSize] = useStickyState("prefs:inseminations:pageSize", 20);
  const [sortBy, setSortBy] = useStickyState("prefs:inseminations:sortBy", "service_date");
  const [sortDir, setSortDir] = useStickyState<"asc" | "desc">(
    "prefs:inseminations:sortDir",
    "desc"
  );
  const [checkDialogId, setCheckDialogId] = useState<string | null>(null);
  const [editingInsemination, setEditingInsemination] = useState<InseminationResponse | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isAdmin = useIsAdmin();
  const perms = usePermissions();
  // Managers edit services too; deleting one stays with admins (backend can_delete)
  const canEdit = perms.editInsemination;
  const canRecord = perms.recordReproduction;
  const { toast } = useToast();
  const deleteMutation = useDeleteInsemination();

  const { data: siresData } = useSires({ limit: 100 });
  const sires = siresData?.items ?? [];

  const { data, isLoading } = useInseminations({
    pregnancy_status: statusFilter !== "all" ? statusFilter : undefined,
    sire_catalog_id: sireFilter !== "all" ? sireFilter : undefined,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    limit: pageSize,
    offset: page * pageSize,
    sort_by: sortBy,
    sort_dir: sortDir,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const onSort = (key: string) => {
    setPage(0);
    setSortBy((prev) => {
      if (prev === key) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
        return prev;
      }
      setSortDir('asc');
      return key;
    });
  };

  const renderHeader = (label: string, key: string) => {
    const isActive = sortBy === key;
    const icon = !isActive ? (
      <ArrowUpDown className="ml-1 h-3.5 w-3.5 opacity-50" />
    ) : sortDir === 'asc' ? (
      <ChevronUp className="ml-1 h-3.5 w-3.5" />
    ) : (
      <ChevronDown className="ml-1 h-3.5 w-3.5" />
    );
    return (
      <button
        type="button"
        className={`inline-flex items-center hover:text-foreground ${isActive ? 'text-foreground font-semibold' : 'text-muted-foreground'}`}
        onClick={() => onSort(key)}
      >
        <span>{label}</span>
        {icon}
      </button>
    );
  };

  return (
    <Page>
      <PageHeader
        title={t("reproduction.inseminations")}
        back="/reproduction"
        actions={
          canRecord && (
            <Button onClick={() => navigate("/reproduction/inseminations/new")}>
              <Plus />
              {t("reproduction.newInsemination")}
            </Button>
          )
        }
      />

      {/* Filters */}
      {/* Sin búsqueda: ningún filtro debe estirarse como el primer hijo de FilterBar */}
      <FilterBar className="sm:[&>*:first-child]:min-w-0 sm:[&>*:first-child]:flex-none">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
          <SelectTrigger size="sm" className="sm:w-44" aria-label={t("reproduction.pregnancyStatus")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("reproduction.all")}</SelectItem>
            <SelectItem value="PENDING">{t("reproduction.pending")}</SelectItem>
            <SelectItem value="CONFIRMED">{t("reproduction.confirmed")}</SelectItem>
            <SelectItem value="OPEN">{t("reproduction.open")}</SelectItem>
            <SelectItem value="LOST">{t("reproduction.lost")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={sireFilter} onValueChange={(v) => { setSireFilter(v); setPage(0); }}>
          <SelectTrigger size="sm" className="sm:w-52" aria-label={t("reproduction.sire")}>
            <SelectValue placeholder={t("reproduction.selectSire")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("reproduction.all")} - {t("reproduction.sires")}</SelectItem>
            {sires.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <DateInput
          size="sm"
          className="sm:w-40"
          value={dateFrom}
          onChange={(e) => { setDateFrom(e.target.value); setPage(0); }}
          aria-label={t("reproduction.serviceDate")}
        />
        <DateInput
          size="sm"
          className="sm:w-40"
          value={dateTo}
          onChange={(e) => { setDateTo(e.target.value); setPage(0); }}
          aria-label={t("reproduction.serviceDate")}
        />
      </FilterBar>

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
            icon={Syringe}
            title={t("reproduction.noInseminations")}
            action={
              canRecord ? (
                <Button size="sm" onClick={() => navigate("/reproduction/inseminations/new")}>
                  <Plus />
                  {t("reproduction.newInsemination")}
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
                  <TableHead>{renderHeader("Animal", "animal")}</TableHead>
                  <TableHead>{renderHeader(t("reproduction.sire"), "sire")}</TableHead>
                  <TableHead>{renderHeader(t("reproduction.serviceDate"), "service_date")}</TableHead>
                  <TableHead>{renderHeader(t("reproduction.method"), "method")}</TableHead>
                  <TableHead>{renderHeader(t("reproduction.technician"), "technician")}</TableHead>
                  <TableHead className="text-center">{renderHeader(t("reproduction.pregnancyStatus"), "pregnancy_status")}</TableHead>
                  <TableHead className="text-right">{renderHeader(t("reproduction.daysSinceService"), "service_date")}</TableHead>
                  <TableHead className="text-center">{renderHeader(t("reproduction.expectedCalvingDate"), "expected_calving_date")}</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((ins) => {
                  const daysSince = Math.floor(
                    (Date.now() - new Date(ins.service_date).getTime()) / (1000 * 60 * 60 * 24)
                  );
                  return (
                    <TableRow
                      key={ins.id}
                      className={canEdit ? "cursor-pointer hover:bg-muted/50" : undefined}
                      onClick={canEdit ? () => setEditingInsemination(ins) : undefined}
                    >
                      <TableCell className="font-medium">
                        {ins.animal_tag || "-"}{ins.animal_name ? ` - ${ins.animal_name}` : ""}
                      </TableCell>
                      <TableCell>{ins.sire_name || "-"}</TableCell>
                      <TableCell>
                        {formatDateOnly(ins.service_date)}
                      </TableCell>
                      <TableCell>{t(`reproduction.method${ins.method}`)}</TableCell>
                      <TableCell>{ins.technician || "-"}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={STATUS_VARIANTS[ins.pregnancy_status] || "muted"}>
                          {t(`reproduction.${ins.pregnancy_status.toLowerCase()}`)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{daysSince}d</TableCell>
                      <TableCell className="text-center">
                        {ins.expected_calving_date
                          ? formatDateOnly(ins.expected_calving_date)
                          : "-"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          {ins.pregnancy_status === "PENDING" && canRecord ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCheckDialogId(ins.id);
                              }}
                            >
                              {t("reproduction.recordCheck")}
                            </Button>
                          ) : (
                            <div className="w-[120px]" />
                          )}
                          {canEdit && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingInsemination(ins);
                                }}
                                aria-label={t("common.edit")}
                              >
                                <Pencil />
                              </Button>
                              {isAdmin && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="text-destructive hover:text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeletingId(ins.id);
                                  }}
                                  aria-label={t("common.delete")}
                                >
                                  <Trash2 />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <TablePagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
            />
          </Card>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {items.map((ins) => {
              const daysSince = Math.floor(
                (Date.now() - new Date(ins.service_date).getTime()) / (1000 * 60 * 60 * 24)
              );
              return (
                <Card
                  key={ins.id}
                  className={canEdit ? "cursor-pointer active:bg-muted/50" : undefined}
                  onClick={canEdit ? () => setEditingInsemination(ins) : undefined}
                >
                  <CardContent className="pt-[var(--card-p)]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-medium">
                          {ins.animal_tag || "-"}{ins.animal_name ? ` - ${ins.animal_name}` : ""}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateOnly(ins.service_date)} -{" "}
                          {t(`reproduction.method${ins.method}`)}
                        </p>
                        {ins.sire_name && (
                          <p className="text-xs text-muted-foreground">
                            {t("reproduction.sire")}: {ins.sire_name}
                          </p>
                        )}
                        {ins.technician && (
                          <p className="text-xs text-muted-foreground">{ins.technician}</p>
                        )}
                        <p className="text-xs text-muted-foreground tabular-nums">{daysSince}d</p>
                      </div>
                      <Badge variant={STATUS_VARIANTS[ins.pregnancy_status] || "muted"}>
                        {t(`reproduction.${ins.pregnancy_status.toLowerCase()}`)}
                      </Badge>
                    </div>
                    {((ins.pregnancy_status === "PENDING" && canRecord) || canEdit) && (
                      <div className="mt-3 flex flex-wrap items-center gap-1 border-t pt-3">
                        {ins.pregnancy_status === "PENDING" && canRecord && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCheckDialogId(ins.id);
                            }}
                          >
                            {t("reproduction.recordCheck")}
                          </Button>
                        )}
                        {canEdit && (
                          <div className="ml-auto flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingInsemination(ins);
                              }}
                              aria-label={t("common.edit")}
                            >
                              <Pencil />
                            </Button>
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-destructive hover:text-destructive"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingId(ins.id);
                                }}
                                aria-label={t("common.delete")}
                              >
                                <Trash2 />
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
            <Card>
              <TablePagination
              page={page}
              pageSize={pageSize}
              total={total}
              onPageChange={setPage}
              onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
            />
            </Card>
          </div>
        </>
      )}

      {checkDialogId && (
        <PregnancyCheckDialog
          inseminationId={checkDialogId}
          isOpen={!!checkDialogId}
          onClose={() => setCheckDialogId(null)}
        />
      )}

      <EditInseminationDialog
        open={!!editingInsemination}
        onOpenChange={(open) => { if (!open) setEditingInsemination(null); }}
        insemination={editingInsemination}
      />

      <ConfirmDialog
        open={!!deletingId}
        onOpenChange={(open) => { if (!open) setDeletingId(null); }}
        title={t("reproduction.deleteInsemination")}
        description={t("reproduction.confirmDeleteInsemination")}
        onConfirm={async () => {
          try {
            await deleteMutation.mutateAsync(deletingId!);
            toast({ title: t("reproduction.inseminationDeleted") });
          } catch (err) {
            toast({
              title: t("reproduction.couldNotDeleteInsemination"),
              description: getApiErrorMessage(err, t("common.errorOccurred")),
              variant: "destructive",
            });
            throw err;
          }
        }}
      />
    </Page>
  );
}
