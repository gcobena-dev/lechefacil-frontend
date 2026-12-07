import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/useTranslation";
import { useVoidAnimalEvent } from "@/hooks/useAnimalEvents";
import { getEventTypeLabel, type AnimalEvent } from "@/services/animalEvents";
import { getApiErrorMessage } from "@/utils/errors";
import { formatDate } from "@/utils/format";

interface VoidEventDialogProps {
  animalId: string;
  event: AnimalEvent | null;
  onOpenChange: (open: boolean) => void;
}

const MAX_REASON = 500;

/**
 * Asks why the event is being annulled, voids it and tells the user, in plain
 * words, what the backend undid (lactation reopened, calf removed, ...).
 */
export default function VoidEventDialog({ animalId, event, onOpenChange }: VoidEventDialogProps) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const voidMutation = useVoidAnimalEvent(animalId);

  useEffect(() => {
    if (event) {
      setReason("");
      setError(null);
    }
  }, [event]);

  const trimmed = reason.trim();

  const handleSubmit = async () => {
    if (!event) return;
    if (!trimmed) {
      setError(t("animals.voidEvent.reasonRequired"));
      return;
    }
    try {
      const result = await voidMutation.mutateAsync({ eventId: event.id, reason: trimmed });
      const lines = (result.reverted ?? []).map((code) =>
        t(`animals.voidEvent.reverted.${code}`, { defaultValue: code })
      );
      toast.success(t("animals.voidEvent.success"), {
        description: lines.length > 0 ? lines.join(" · ") : t("animals.voidEvent.nothingReverted"),
      });
      onOpenChange(false);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 422) {
        setError(t("animals.voidEvent.notLast"));
      } else if (status === 403) {
        setError(t("animals.voidEvent.forbidden"));
      } else {
        setError(getApiErrorMessage(err, t("animals.voidEvent.error")));
      }
    }
  };

  const busy = voidMutation.isPending;

  return (
    <Dialog open={!!event} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("animals.voidEvent.title")}</DialogTitle>
          <DialogDescription>
            {event &&
              t("animals.voidEvent.description", {
                event: t(getEventTypeLabel(event.type)),
                date: formatDate(event.occurred_at),
              })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="void-reason">{t("animals.voidEvent.reason")} *</Label>
          <Textarea
            id="void-reason"
            value={reason}
            maxLength={MAX_REASON}
            placeholder={t("animals.voidEvent.reasonPlaceholder")}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            aria-invalid={!!error}
            rows={3}
          />
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" onClick={handleSubmit} disabled={busy || !trimmed}>
            {busy ? t("common.processing") : t("animals.voidEvent.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
