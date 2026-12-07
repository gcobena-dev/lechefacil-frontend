import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/usePermissions";
import { deleteMilkProduction, updateMilkProduction, type MilkProductionItem } from "@/services/milkProductions";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import ShiftBadge from "@/components/milk/ShiftBadge";
import { getApiErrorMessage } from "@/utils/errors";
import { formatDateOnly, parseDecimal } from "@/utils/format";
import { Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface EditProductionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  production: MilkProductionItem | null;
  onSuccess?: () => void;
}

export default function EditProductionDialog({
  open,
  onOpenChange,
  production,
  onSuccess,
}: EditProductionDialogProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const perms = usePermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [inputQuantity, setInputQuantity] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (production && open) {
      setInputQuantity(production.input_quantity);
      setNotes(production.notes ?? "");
    }
  }, [production, open]);

  const mutation = useMutation({
    mutationFn: (payload: { version: number; input_quantity?: string; notes?: string }) =>
      updateMilkProduction(production!.id, payload),
  });

  if (!perms.editMilk || !production) return null;

  const quantity = parseDecimal(inputQuantity);
  const quantityInvalid = !Number.isFinite(quantity) || quantity <= 0;

  const handleDelete = async () => {
    try {
      await deleteMilkProduction(production.id);
      toast({ title: t("milk.productionDeleted") });
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast({
        title: t("milk.couldNotDeleteProduction"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
      throw err;
    }
  };

  const handleSubmit = async () => {
    if (quantityInvalid) return;
    try {
      await mutation.mutateAsync({
        version: production.version,
        input_quantity: String(quantity),
        notes: notes || undefined,
      });
      toast({
        title: t("milk.productionUpdated"),
        description: t("milk.productionUpdatedDescription"),
      });
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast({
        title: t("milk.couldNotUpdateProduction"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("milk.editProductionTitle")}</DialogTitle>
          <DialogDescription>{t("milk.editProductionDescription")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Info */}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>{formatDateOnly(production.date_time)}</span>
            <ShiftBadge shift={production.shift} />
          </div>

          {/* Input quantity */}
          <div className="space-y-2">
            <Label htmlFor="edit-input-quantity">{t("milk.newQuantity")}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="edit-input-quantity"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={inputQuantity}
                onChange={(e) => setInputQuantity(e.target.value)}
                aria-invalid={!!inputQuantity && quantityInvalid}
              />
              <span className="text-sm text-muted-foreground whitespace-nowrap">
                {production.input_unit.toUpperCase()}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("milk.currentValue")}: {production.input_quantity} {production.input_unit.toUpperCase()}
            </p>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="edit-notes">{t("milk.notes")}</Label>
            <Textarea
              id="edit-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          {perms.deleteMilk ? (
            <Button variant="ghost" className="text-destructive hover:text-destructive sm:mr-auto" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4 mr-2" />
              {t("common.delete")}
            </Button>
          ) : <span />}
          <div className="flex flex-col-reverse sm:flex-row gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              {t("milk.cancelLabel")}
            </Button>
            <Button onClick={handleSubmit} disabled={quantityInvalid || mutation.isPending}>
              {mutation.isPending ? t("milk.saving") : t("milk.save")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <ConfirmDialog
      open={confirmDelete}
      onOpenChange={setConfirmDelete}
      title={t("milk.deleteProductionTitle")}
      description={t("milk.deleteProductionDescription", {
        date: formatDateOnly(production.date_time),
        quantity: production.input_quantity,
        unit: production.input_unit.toUpperCase(),
      })}
      onConfirm={handleDelete}
    />
    </>
  );
}
