import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
        <CardTitle className="text-lg">{t("milk.buyersLabel")}</CardTitle>
        {inactiveCount > 0 && (
          <div className="flex items-center gap-2">
            <Switch id="buyers-show-inactive" checked={showInactive} onCheckedChange={setShowInactive} />
            <Label htmlFor="buyers-show-inactive" className="text-sm font-normal">
              {t("milk.showInactiveBuyers", { count: inactiveCount })}
            </Label>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {visible.length === 0 ? (
          <p className="text-center text-muted-foreground py-6">{t("milk.noBuyers")}</p>
        ) : (
          visible.map((buyer) => {
            const active = buyer.is_active !== false;
            return (
              <div
                key={buyer.id}
                className="flex flex-wrap items-center justify-between gap-2 border border-border rounded-lg px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className={`font-medium truncate ${active ? "" : "text-muted-foreground"}`}>
                    {buyer.name}
                    {buyer.code && <span className="ml-2 text-xs text-muted-foreground">{buyer.code}</span>}
                  </p>
                  {buyer.contact && <p className="text-xs text-muted-foreground truncate">{buyer.contact}</p>}
                  {buyer.quality_rules && (
                    <p className="text-xs text-primary">{t("milk.qualityRules.badge")}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={active ? "default" : "secondary"}>
                    {active ? t("milk.active") : t("common.inactive")}
                  </Badge>
                  {canManage && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("milk.editBuyer")}
                        onClick={() => openEdit(buyer)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setToggling(buyer)}>
                        {active ? t("milk.deactivate") : t("milk.activate")}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </CardContent>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("milk.editBuyer")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="buyer-edit-name">{t("milk.nameRequired")}</Label>
              <Input
                id="buyer-edit-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                aria-invalid={!form.name.trim()}
              />
              {!form.name.trim() && <p className="text-xs text-destructive">{t("milk.enterBuyerName")}</p>}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="buyer-edit-code">{t("milk.code")}</Label>
                <Input
                  id="buyer-edit-code"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="buyer-edit-contact">{t("milk.contactLabel")}</Label>
                <Input
                  id="buyer-edit-contact"
                  value={form.contact}
                  onChange={(e) => setForm((f) => ({ ...f, contact: e.target.value }))}
                />
              </div>
            </div>
            <div className="rounded-md border p-3 space-y-3">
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
          <DialogFooter className="gap-2">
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
