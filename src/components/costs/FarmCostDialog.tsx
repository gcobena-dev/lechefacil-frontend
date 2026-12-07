import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/hooks/useTranslation";
import { getLots } from "@/services/lots";
import {
  COST_CATEGORIES,
  createFarmCost,
  updateFarmCost,
  type CostCategory,
  type FarmCost,
  type FarmCostPayload,
} from "@/services/farmCosts";
import { getTodayLocalDateString } from "@/utils/dateUtils";
import { normalizeDecimalInput, parseDecimal } from "@/utils/format";
import { getApiErrorMessage } from "@/utils/errors";

const NO_LOT = "__none__";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Cost to edit; null to add a new one. */
  cost: FarmCost | null;
}

/** Add or edit one farm cost (feed, vet, labour, other). */
export default function FarmCostDialog({ open, onOpenChange, cost }: Props) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const today = getTodayLocalDateString();
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<CostCategory>("ALIMENTO");
  const [amount, setAmount] = useState("");
  const [lotId, setLotId] = useState(NO_LOT);
  const [description, setDescription] = useState("");

  const { data: lots = [] } = useQuery({
    queryKey: ["lots", { active: true }],
    queryFn: () => getLots({ active: true }),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!open) return;
    setDate(cost?.date ?? today);
    setCategory(cost?.category ?? "ALIMENTO");
    setAmount(cost ? String(Number(cost.amount)) : "");
    setLotId(cost?.lot_id ?? NO_LOT);
    setDescription(cost?.description ?? "");
  }, [open, cost, today]);

  const parsed = parseDecimal(amount);
  const amountInvalid = !amount.trim() || !Number.isFinite(parsed) || parsed < 0;

  const mutation = useMutation({
    mutationFn: (body: FarmCostPayload) => (cost ? updateFarmCost(cost.id, body) : createFarmCost(body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["farm-costs"] });
      qc.invalidateQueries({ queryKey: ["reports", "margin"] });
      toast.success(cost ? t("costs.updated") : t("costs.created"));
      onOpenChange(false);
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t("costs.saveError"))),
  });

  const save = () => {
    if (amountInvalid || !date) return;
    mutation.mutate({
      date,
      category,
      amount: parsed,
      lot_id: lotId === NO_LOT ? null : lotId,
      description: description.trim() || null,
    });
  };

  // An inactive lot still shows on the cost that uses it
  const lotOptions =
    cost?.lot_id && !lots.some((l) => l.id === cost.lot_id)
      ? [...lots, { id: cost.lot_id, name: cost.lot_name ?? "—", active: false }]
      : lots;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cost ? t("costs.editTitle") : t("costs.newTitle")}</DialogTitle>
          <DialogDescription>{t("costs.dialogDescription")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cost-date">{t("costs.date")}</Label>
              <Input id="cost-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cost-amount">{t("costs.amount")}</Label>
              <Input
                id="cost-amount"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,00"
                value={amount}
                aria-invalid={!!amount && amountInvalid}
                onChange={(e) => setAmount(normalizeDecimalInput(e.target.value))}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cost-category">{t("costs.category")}</Label>
            <Select value={category} onValueChange={(v) => setCategory(v as CostCategory)}>
              <SelectTrigger id="cost-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COST_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    <div className="flex flex-col">
                      <span>{t(`costs.cat.${c}`)}</span>
                      <span className="text-xs text-muted-foreground">{t(`costs.catHint.${c}`)}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cost-lot">{t("costs.lotOptional")}</Label>
            <Select value={lotId} onValueChange={setLotId}>
              <SelectTrigger id="cost-lot">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_LOT}>{t("costs.wholeFarm")}</SelectItem>
                {lotOptions.map((l) => (
                  <SelectItem key={l.id} value={l.id}>
                    {l.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{t("costs.lotHint")}</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cost-description">{t("costs.description")}</Label>
            <Textarea
              id="cost-description"
              rows={2}
              maxLength={1000}
              placeholder={t("costs.descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={save} disabled={amountInvalid || !date || mutation.isPending}>
            {mutation.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
