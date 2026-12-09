import { useState, useEffect } from "react";
import { useTranslation } from "@/hooks/useTranslation";
import { useToast } from "@/hooks/use-toast";
import { usePermissions } from "@/hooks/usePermissions";
import { useUpdateInsemination } from "@/hooks/useReproduction";
import type { InseminationResponse } from "@/services/inseminations";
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
import { Field } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { SireSelector } from "@/components/reproduction/SireSelector";
import { TechnicianAutocomplete } from "@/components/reproduction/TechnicianAutocomplete";

interface EditInseminationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  insemination: InseminationResponse | null;
}

// An ISO instant rendered as the local "YYYY-MM-DDTHH:mm" a datetime-local
// input expects.
function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours(),
  )}:${pad(d.getMinutes())}`;
}

export default function EditInseminationDialog({
  open,
  onOpenChange,
  insemination,
}: EditInseminationDialogProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { editInsemination: canEdit } = usePermissions();

  const [serviceDate, setServiceDate] = useState("");
  const [technician, setTechnician] = useState("");
  const [protocol, setProtocol] = useState("");
  const [heatDetected, setHeatDetected] = useState(false);
  const [notes, setNotes] = useState("");
  const [sireId, setSireId] = useState("");

  const mutation = useUpdateInsemination();

  useEffect(() => {
    if (insemination && open) {
      setServiceDate(toLocalInputValue(insemination.service_date));
      setTechnician(insemination.technician ?? "");
      setProtocol(insemination.protocol ?? "");
      setHeatDetected(insemination.heat_detected);
      setNotes(insemination.notes ?? "");
      setSireId(insemination.sire_catalog_id ?? "");
    }
  }, [insemination, open]);

  if (!canEdit || !insemination) return null;

  const handleSubmit = async () => {
    try {
      await mutation.mutateAsync({
        id: insemination.id,
        payload: {
          service_date: serviceDate ? new Date(serviceDate).toISOString() : undefined,
          technician: technician || undefined,
          protocol: protocol || undefined,
          heat_detected: heatDetected,
          notes: notes || undefined,
          sire_catalog_id: sireId || null,
        },
      });
      toast({ title: t("reproduction.inseminationUpdated") });
      onOpenChange(false);
    } catch {
      toast({
        title: t("reproduction.inseminationUpdated"),
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("reproduction.editInsemination")}</DialogTitle>
          <DialogDescription>{t("reproduction.editInseminationDescription")}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Field label={t("reproduction.serviceDate")} htmlFor="edit-service-date">
            <Input
              id="edit-service-date"
              type="datetime-local"
              value={serviceDate}
              onChange={(e) => setServiceDate(e.target.value)}
            />
          </Field>

          <Field label={t("reproduction.selectSire")}>
            <SireSelector value={sireId} onValueChange={setSireId} />
          </Field>

          <Field label={t("reproduction.technician")} htmlFor="edit-technician">
            <TechnicianAutocomplete
              id="edit-technician"
              value={technician}
              onChange={setTechnician}
              placeholder={t("reproduction.technicianPlaceholder")}
            />
          </Field>

          <Field label={t("reproduction.protocol")} htmlFor="edit-protocol">
            <Input
              id="edit-protocol"
              value={protocol}
              onChange={(e) => setProtocol(e.target.value)}
              placeholder={t("reproduction.protocolPlaceholder")}
            />
          </Field>

          <div className="flex items-center justify-between">
            <Label htmlFor="edit-heat">{t("reproduction.heatDetected")}</Label>
            <Switch
              id="edit-heat"
              checked={heatDetected}
              onCheckedChange={setHeatDetected}
            />
          </div>

          <Field label={t("reproduction.notes")} htmlFor="edit-notes">
            <Textarea
              id="edit-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t("reproduction.notesPlaceholder")}
              rows={3}
            />
          </Field>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("reproduction.cancel")}
          </Button>
          <Button onClick={handleSubmit} disabled={mutation.isPending}>
            {mutation.isPending ? t("reproduction.saving") : t("reproduction.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
