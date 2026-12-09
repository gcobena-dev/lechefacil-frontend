import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Store } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Field, FieldGrid } from "@/components/ui/field";
import TablePagination from "@/components/ui/table-pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import QualityRulesEditor from "./QualityRulesEditor";
import {
  EMPTY_RULES_FORM,
  formToRules,
  rulesError,
  rulesToForm,
  type QualityRulesForm,
} from "@/utils/milkQuality";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { updateBuyer } from "@/services/buyers";
import type { BuyerResponse } from "@/services/types";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/utils/errors";

interface BuyersCardProps {
  /** Every buyer, inactive included. */
  buyers: BuyerResponse[];
  canManage: boolean;
}

/** Buyers list with edit and activate/deactivate (PUT /buyers/{id}). */
export default function BuyersCard({ buyers, canManage }: BuyersCardProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showInactive, setShowInactive] = useState(false);
  const [editing, setEditing] = useState<BuyerResponse | null>(null);
  const [form, setForm] = useState({ name: "", code: "", contact: "" });
  const [qualityOn, setQualityOn] = useState(false);
  const [rules, setRules] = useState<QualityRulesForm>(EMPTY_RULES_FORM);
  const [toggling, setToggling] = useState<BuyerResponse | null>(null);

  const inactiveCount = buyers.filter((b) => b.is_active === false).length;
  const visible = showInactive ? buyers : buyers.filter((b) => b.is_active !== false);

  const saveMutation = useMutation({
    mutationFn: (args: { id: string; body: Parameters<typeof updateBuyer>[1] }) =>
      updateBuyer(args.id, args.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["buyers"] }),
  });

  const openEdit = (b: BuyerResponse) => {
    setForm({ name: b.name, code: b.code ?? "", contact: b.contact ?? "" });
    setQualityOn(!!b.quality_rules);
    setRules(rulesToForm(b.quality_rules));
    setEditing(b);
  };

  const handleSave = async () => {
    if (!editing) return;
    try {
      await saveMutation.mutateAsync({
        id: editing.id,
        body: {
          name: form.name.trim(),
          code: form.code.trim() || null,
          contact: form.contact.trim() || null,
          quality_rules: qualityOn ? formToRules(rules) : null,
        },
      });
      toast({ title: t("milk.buyerUpdated") });
      setEditing(null);
    } catch (err) {
      toast({
        title: t("milk.couldNotUpdateBuyer"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
    }
  };

  const handleToggle = async () => {
    const b = toggling!;
    const activate = b.is_active === false;
    try {
      await saveMutation.mutateAsync({ id: b.id, body: { is_active: activate } });
      toast({ title: activate ? t("milk.buyerActivated") : t("milk.buyerDeactivated") });
    } catch (err) {
      toast({
        title: t("milk.couldNotUpdateBuyer"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
      throw err;
    }
  };

  const PAGE_SIZES = [10, 20, 50];
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0]);
  const pageRows = visible.slice(page * pageSize, (page + 1) * pageSize);

  const nameCell = (buyer: BuyerResponse) => (
    <div className="min-w-0">
      <p className={`truncate font-medium ${buyer.is_active !== false ? "" : "text-muted-foreground"}`}>{buyer.name}</p>
      {buyer.quality_rules && <p className="text-xs text-primary">{t("milk.qualityRules.badge")}</p>}
    </div>
  );
  const statusBadge = (buyer: BuyerResponse) => (
    <Badge variant={buyer.is_active !== false ? "success" : "muted"}>
      {buyer.is_active !== false ? t("milk.active") : t("common.inactive")}
    </Badge>
  );
  const actions = (buyer: BuyerResponse) => (
    <div className="flex items-center justify-end gap-1">
      <Button variant="ghost" size="icon-sm" aria-label={t("milk.editBuyer")} onClick={() => openEdit(buyer)}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button variant="outline" size="sm" onClick={() => setToggling(buyer)}>
        {buyer.is_active !== false ? t("milk.deactivate") : t("milk.activate")}
      </Button>
    </div>
  );

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle>{t("milk.buyersLabel")}</CardTitle>
        {inactiveCount > 0 && (
          <div className="flex items-center gap-2">
            <Switch
              id="buyers-show-inactive"
              checked={showInactive}
              onCheckedChange={(v) => {
                setShowInactive(v);
                setPage(0);
              }}
            />
            <Label htmlFor="buyers-show-inactive" className="text-sm font-normal">
              {t("milk.showInactiveBuyers", { count: inactiveCount })}
            </Label>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {visible.length === 0 ? (
          <EmptyState size="sm" icon={Store} title={t("milk.noBuyers")} />
        ) : (
          <div className="overflow-hidden rounded-lg border">
            {/* Desktop */}
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("milk.buyerLabel")}</TableHead>
                    <TableHead>{t("milk.code")}</TableHead>
                    <TableHead>{t("milk.contactLabel")}</TableHead>
                    <TableHead>{t("milk.statusLabel")}</TableHead>
                    {canManage && <TableHead className="w-40" />}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageRows.map((buyer) => (
                    <TableRow key={buyer.id}>
                      <TableCell>{nameCell(buyer)}</TableCell>
                      <TableCell className="text-muted-foreground">{buyer.code || "—"}</TableCell>
                      <TableCell className="max-w-56 truncate text-muted-foreground">{buyer.contact || "—"}</TableCell>
                      <TableCell>{statusBadge(buyer)}</TableCell>
                      {canManage && <TableCell>{actions(buyer)}</TableCell>}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {/* Mobile */}
            <ul className="divide-y md:hidden">
              {pageRows.map((buyer) => (
                <li key={buyer.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1 space-y-1">
                    {nameCell(buyer)}
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {statusBadge(buyer)}
                      {buyer.contact && <span className="truncate">{buyer.contact}</span>}
                    </div>
                  </div>
                  {canManage && actions(buyer)}
                </li>
              ))}
            </ul>
            {visible.length > PAGE_SIZES[0] && (
              <TablePagination
                page={page}
                pageSize={pageSize}
                total={visible.length}
                pageSizeOptions={PAGE_SIZES}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            )}
          </div>
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("milk.editBuyer")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Field
              label={t("milk.nameRequired")}
              htmlFor="buyer-edit-name"
              error={!form.name.trim() ? t("milk.enterBuyerName") : undefined}
            >
              <Input
                id="buyer-edit-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                aria-invalid={!form.name.trim()}
              />
            </Field>
            <FieldGrid>
              <Field label={t("milk.code")} htmlFor="buyer-edit-code">
                <Input
                  id="buyer-edit-code"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                />
              </Field>
              <Field label={t("milk.contactLabel")} htmlFor="buyer-edit-contact">
                <Input
                  id="buyer-edit-contact"
                  value={form.contact}
                  onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
                />
              </Field>
            </FieldGrid>
            <div className="space-y-3 rounded-lg border p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Label htmlFor="buyer-quality-on" className="text-sm font-medium">
                    {t("milk.qualityRules.title")}
                  </Label>
                  <p className="text-xs text-muted-foreground">{t("milk.qualityRules.toggleHint")}</p>
                </div>
                <Switch id="buyer-quality-on" checked={qualityOn} onCheckedChange={setQualityOn} />
              </div>
              {qualityOn && <QualityRulesEditor value={rules} onChange={setRules} />}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleSave} disabled={!form.name.trim() || (qualityOn && !!rulesError(rules)) || saveMutation.isPending}>
              {saveMutation.isPending ? t("milk.saving") : t("common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!toggling}
        onOpenChange={(o) => !o && setToggling(null)}
        destructive={toggling?.is_active !== false}
        title={toggling?.is_active === false ? t("milk.activateBuyerTitle") : t("milk.deactivateBuyerTitle")}
        description={
          toggling
            ? toggling.is_active === false
              ? t("milk.activateBuyerDescription", { name: toggling.name })
              : t("milk.deactivateBuyerDescription", { name: toggling.name })
            : undefined
        }
        confirmLabel={toggling?.is_active === false ? t("milk.activate") : t("milk.deactivate")}
        onConfirm={handleToggle}
      />
    </Card>
  );
}
