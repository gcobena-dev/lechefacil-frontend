import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/useTranslation";
import { normalizeDecimalInput, normalizeSignedDecimalInput } from "@/utils/format";
import { rulesError, type QualityRulesForm, type TierForm } from "@/utils/milkQuality";

interface Props {
  value: QualityRulesForm;
  onChange: (v: QualityRulesForm) => void;
}

/** Editor of a buyer's "pago por calidad": fat/protein bonus and SCC/UFC tables. */
export default function QualityRulesEditor({ value, onChange }: Props) {
  const { t } = useTranslation();
  const set = (patch: Partial<QualityRulesForm>) => onChange({ ...value, ...patch });

  const pair = (
    title: string,
    baseKey: "fatBase" | "proteinBase",
    bonusKey: "fatBonus" | "proteinBonus",
    id: string
  ) => (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{title}</legend>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label htmlFor={`${id}-base`} className="text-xs text-muted-foreground">
            {t("milk.qualityRules.base")}
          </Label>
          <Input
            id={`${id}-base`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="3,5"
            value={value[baseKey]}
            onChange={(e) => set({ [baseKey]: normalizeDecimalInput(e.target.value) })}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`${id}-bonus`} className="text-xs text-muted-foreground">
            {t("milk.qualityRules.bonusPerTenth")}
          </Label>
          <Input
            id={`${id}-bonus`}
            autoComplete="off"
            placeholder="0,002"
            value={value[bonusKey]}
            onChange={(e) => set({ [bonusKey]: normalizeSignedDecimalInput(e.target.value) })}
          />
        </div>
      </div>
    </fieldset>
  );

  const tiers = (title: string, key: "scc" | "ufc", help: string) => {
    const rows = value[key];
    const update = (i: number, patch: Partial<TierForm>) =>
      set({ [key]: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
    return (
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{title}</legend>
        <p className="text-xs text-muted-foreground">{help}</p>
        {rows.length > 0 && (
          <div className="grid grid-cols-[1fr_1fr_auto] gap-2 text-xs text-muted-foreground">
            <span>{t("milk.qualityRules.upTo")}</span>
            <span>{t("milk.qualityRules.adjustmentPerLiter")}</span>
            <span className="w-9" />
          </div>
        )}
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2">
            <Input
              inputMode="numeric"
              autoComplete="off"
              aria-label={`${title} · ${t("milk.qualityRules.upTo")} ${i + 1}`}
              placeholder={t("milk.qualityRules.noLimit")}
              value={r.max}
              onChange={(e) => update(i, { max: e.target.value.replace(/\D/g, "") })}
            />
            {/* Plain text keyboard: phone number pads have no minus sign for penalties */}
            <Input
              autoComplete="off"
              aria-label={`${title} · ${t("milk.qualityRules.adjustmentPerLiter")} ${i + 1}`}
              placeholder="0,01"
              value={r.adjustment}
              onChange={(e) => update(i, { adjustment: normalizeSignedDecimalInput(e.target.value) })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-10 w-9"
              aria-label={t("milk.qualityRules.removeTier")}
              onClick={() => set({ [key]: rows.filter((_, j) => j !== i) })}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => set({ [key]: [...rows, { max: "", adjustment: "" }] })}
        >
          <Plus className="mr-1 h-4 w-4" />
          {t("milk.qualityRules.addTier")}
        </Button>
      </fieldset>
    );
  };

  const err = rulesError(value);

  return (
    <div className="space-y-4" data-testid="quality-rules-editor">
      <p className="text-xs text-muted-foreground leading-relaxed">{t("milk.qualityRules.intro")}</p>
      {pair(t("milk.qualityRules.fat"), "fatBase", "fatBonus", "qr-fat")}
      {pair(t("milk.qualityRules.protein"), "proteinBase", "proteinBonus", "qr-protein")}
      <p className="text-xs text-muted-foreground">{t("milk.qualityRules.bonusHelp")}</p>
      {tiers(t("milk.qualityRules.scc"), "scc", t("milk.qualityRules.tiersHelp"))}
      {tiers(t("milk.qualityRules.ufc"), "ufc", t("milk.qualityRules.tiersHelpUfc"))}
      {err && <p className="text-xs text-destructive">{t(err)}</p>}
    </div>
  );
}
