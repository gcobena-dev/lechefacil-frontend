import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/hooks/useTranslation";
import { HEALTH_TYPES, HEALTH_TYPE_KEYS } from "@/components/health/healthTypes";
import { useToast } from "@/hooks/use-toast";
import { getLots } from "@/services/lots";
import {
  createHealthProtocol,
  updateHealthProtocol,
  type HealthProtocol,
  type HealthProtocolPayload,
  type ProtocolScope,
} from "@/services/healthProtocols";
import type { HealthEventType } from "@/services/healthRecords";
import { getApiErrorMessage } from "@/utils/errors";
import { invalidateProtocolQueries } from "@/lib/queryInvalidation";


const toInt = (v: string) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : null;
};

interface Props {
  /** null: new protocol. */
  protocol: HealthProtocol | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Create or edit a health protocol. Mount with a key per protocol. */
export default function ProtocolFormDialog({ protocol, open, onOpenChange }: Props) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [name, setName] = useState(protocol?.name ?? "");
  const [eventType, setEventType] = useState<HealthEventType>(protocol?.event_type ?? "VACCINATION");
  const [product, setProduct] = useState(protocol?.product ?? "");
  const [intervalDays, setIntervalDays] = useState(protocol ? String(protocol.interval_days) : "");
  const [scope, setScope] = useState<ProtocolScope>(protocol?.scope ?? "ALL");
  const [lotId, setLotId] = useState(protocol?.lot_id ?? "");
  const [minAge, setMinAge] = useState(protocol?.min_age_months != null ? String(protocol.min_age_months) : "");
  const [maxAge, setMaxAge] = useState(protocol?.max_age_months != null ? String(protocol.max_age_months) : "");
  const [withdrawal, setWithdrawal] = useState(protocol?.withdrawal_days != null ? String(protocol.withdrawal_days) : "");
  const [notes, setNotes] = useState(protocol?.notes ?? "");
  const [active, setActive] = useState(protocol?.active ?? true);
  const [tried, setTried] = useState(false);

  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
    staleTime: 5 * 60 * 1000,
  });

  const minN = toInt(minAge);
  const maxN = toInt(maxAge);
  const errors = {
    name: !name.trim() ? t("protocols.nameRequired") : null,
    interval: !(toInt(intervalDays) && toInt(intervalDays)! > 0) ? t("protocols.intervalRequired") : null,
    lot: scope === "LOT" && !lotId ? t("protocols.lotRequired") : null,
    age: minN != null && maxN != null && minN > maxN ? t("protocols.ageInvalid") : null,
  };
  const hasErrors = Object.values(errors).some(Boolean);

  const mutation = useMutation({
    mutationFn: (payload: HealthProtocolPayload) =>
      protocol ? updateHealthProtocol(protocol.id, payload) : createHealthProtocol(payload),
    onSuccess: () => {
      void invalidateProtocolQueries(queryClient);
      toast({ title: t("protocols.saved") });
      onOpenChange(false);
    },
    onError: (e) => toast({ variant: "destructive", title: t("protocols.saveError"), description: getApiErrorMessage(e, t("protocols.saveError")) }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (hasErrors) return;
    mutation.mutate({
      name: name.trim(),
      event_type: eventType,
      product: product.trim() || null,
      interval_days: toInt(intervalDays)!,
      scope,
      lot_id: scope === "LOT" ? lotId : null,
      min_age_months: minN,
      max_age_months: maxN,
      withdrawal_days: toInt(withdrawal),
      notes: notes.trim() || null,
      active,
    });
  };

  const err = (k: keyof typeof errors) => tried && errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-lg">
        <DialogHeader>
          <DialogTitle>{protocol ? t("protocols.editProtocol") : t("protocols.newProtocol")}</DialogTitle>
        </DialogHeader>
        <form id="protocol-form" onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="protocol-name">{t("protocols.name")} *</Label>
            <Input id="protocol-name" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("protocols.namePlaceholder")} maxLength={120} />
            {err("name")}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("protocols.eventType")}</Label>
              <Select value={eventType} onValueChange={(v) => setEventType(v as HealthEventType)}>
                <SelectTrigger aria-label={t("protocols.eventType")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {HEALTH_TYPES.map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(HEALTH_TYPE_KEYS[k])}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="protocol-interval">{t("protocols.interval")} *</Label>
              <Input id="protocol-interval" inputMode="numeric" value={intervalDays} onChange={(e) => setIntervalDays(e.target.value.replace(/\D/g, ""))} placeholder="180" />
              {err("interval")}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="protocol-product">{t("protocols.product")}</Label>
            <Input id="protocol-product" value={product} onChange={(e) => setProduct(e.target.value)} placeholder={t("protocols.productPlaceholder")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>{t("protocols.scope")}</Label>
              <Select value={scope} onValueChange={(v) => setScope(v as ProtocolScope)}>
                <SelectTrigger aria-label={t("protocols.scope")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">{t("protocols.scopeALL")}</SelectItem>
                  <SelectItem value="FEMALES">{t("protocols.scopeFEMALES")}</SelectItem>
                  <SelectItem value="LOT">{t("protocols.scopeLOT")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {scope === "LOT" && (
              <div className="space-y-1.5">
                <Label>{t("protocols.lot")} *</Label>
                <Select value={lotId} onValueChange={setLotId}>
                  <SelectTrigger aria-label={t("protocols.lot")}>
                    <SelectValue placeholder={t("protocols.selectLot")} />
                  </SelectTrigger>
                  <SelectContent>
                    {lots.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {err("lot")}
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label>{t("protocols.ageRange")}</Label>
            <div className="grid grid-cols-2 gap-3">
              <Input inputMode="numeric" aria-label={t("protocols.minAge")} placeholder={t("protocols.minAge")} value={minAge} onChange={(e) => setMinAge(e.target.value.replace(/\D/g, ""))} />
              <Input inputMode="numeric" aria-label={t("protocols.maxAge")} placeholder={t("protocols.maxAge")} value={maxAge} onChange={(e) => setMaxAge(e.target.value.replace(/\D/g, ""))} />
            </div>
            {err("age")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="protocol-withdrawal">{t("protocols.withdrawalDays")}</Label>
            <Input id="protocol-withdrawal" inputMode="numeric" value={withdrawal} onChange={(e) => setWithdrawal(e.target.value.replace(/\D/g, ""))} placeholder="0" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="protocol-notes">{t("protocols.notes")}</Label>
            <Textarea id="protocol-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          {protocol && (
            <div className="flex items-center justify-between">
              <Label htmlFor="protocol-active">{t("protocols.active")}</Label>
              <Switch id="protocol-active" checked={active} onCheckedChange={setActive} />
            </div>
          )}
        </form>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t("protocols.cancel")}
          </Button>
          <Button type="submit" form="protocol-form" disabled={mutation.isPending}>
            {mutation.isPending ? t("protocols.saving") : t("protocols.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
