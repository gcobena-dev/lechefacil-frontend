import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/usePermissions";
import { deleteMilkDelivery, updateMilkDelivery } from "@/services/milkDeliveries";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { getApiErrorMessage } from "@/utils/errors";
import { parseDecimal } from "@/utils/format";
import { Trash2 } from "lucide-react";
import type { MilkDeliveryResponse } from "@/services/types";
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
import { formatDateOnly } from "@/utils/format";

interface EditDeliveryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  delivery: MilkDeliveryResponse | null;
  buyerName?: string;
  onSuccess?: () => void;
}

export default function EditDeliveryDialog({
  open,
  onOpenChange,
  delivery,
  buyerName,
  onSuccess,
}: EditDeliveryDialogProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const perms = usePermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [volumeL, setVolumeL] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (delivery && open) {
      setVolumeL(String(delivery.volume_l));
      setNotes(delivery.notes ?? "");
    }
  }, [delivery, open]);

  const mutation = useMutation({
    mutationFn: (payload: { version: number; volume_l?: number; notes?: string }) =>
      updateMilkDelivery(delivery!.id, payload),
  });

  if (!perms.editMilk || !delivery) return null;

  const parsed = parseDecimal(volumeL);
  const volumeInvalid = !Number.isFinite(parsed) || parsed <= 0;

  const handleDelete = async () => {
    try {
      await deleteMilkDelivery(delivery.id);
      toast({ title: t("milk.deliveryDeleted") });
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast({
        title: t("milk.couldNotDeleteDelivery"),
        description: getApiErrorMessage(err, t("common.errorOccurred")),
        variant: "destructive",
      });
      throw err;
    }
  };

  const handleSubmit = async () => {
    if (volumeInvalid) return;

    try {
      await mutation.mutateAsync({
        version: delivery.version,
        volume_l: parsed,
        notes: notes || undefined,
      });
      toast({
        title: t("milk.deliveryUpdated"),
        description: t("milk.deliveryUpdatedDescription"),
      });
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      toast({
        title: t("milk.couldNotUpdateDelivery"),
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
          <DialogTitle>{t("milk.editDeliveryTitle")}</DialogTitle>
          <DialogDescription>{t("milk.editDeliveryDescription")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Info */}
          <div className="text-sm text-muted-foreground space-y-1">
            <p>{buyerName ?? delivery.buyer_name ?? t("milk.unknownBuyer")}</p>
            <p>{formatDateOnly(delivery.date_time)}</p>
          </div>

          {/* Volume */}
          <div className="space-y-2">
            <Label htmlFor="edit-volume">{t("milk.newVolume")}</Label>
            <Input
              id="edit-volume"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={volumeL}
              onChange={(e) => setVolumeL(e.target.value)}
              aria-invalid={!!volumeL && volumeInvalid}
            />
            <p className="text-xs text-muted-foreground">
              {t("milk.currentValue")}: {delivery.volume_l} L
            </p>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="edit-delivery-notes">{t("milk.notes")}</Label>
            <Textarea
              id="edit-delivery-notes"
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
            <Button onClick={handleSubmit} disabled={volumeInvalid || mutation.isPending}>
              {mutation.isPending ? t("milk.saving") : t("milk.save")}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    <ConfirmDialog
      open={confirmDelete}
      onOpenChange={setConfirmDelete}
      title={t("milk.deleteDeliveryTitle")}
      description={t("milk.deleteDeliveryDescription", {
        date: formatDateOnly(delivery.date_time),
        liters: delivery.volume_l,
        buyer: buyerName ?? delivery.buyer_name ?? t("milk.unknownBuyer"),
      })}
      onConfirm={handleDelete}
    />
    </>
  );
}
