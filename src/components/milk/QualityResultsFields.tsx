import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/useTranslation";
import { normalizeDecimalInput } from "@/utils/format";
import { qualityErrors, type QualityResultsValue } from "@/utils/milkQuality";

interface Props {
  value: QualityResultsValue;
  onChange: (v: QualityResultsValue) => void;
  idPrefix: string;
}

/** Fat %, protein %, SCC and UFC: all optional, usually from the buyer's lab. */
export default function QualityResultsFields({ value, onChange, idPrefix }: Props) {
  const { t } = useTranslation();
  const errors = qualityErrors(value);
  const fields: { key: keyof QualityResultsValue; label: string; hint: string; decimal: boolean }[] = [
    { key: "fatPct", label: t("milk.lab.fat"), hint: t("milk.lab.fatHint"), decimal: true },
    { key: "proteinPct", label: t("milk.lab.protein"), hint: t("milk.lab.proteinHint"), decimal: true },
    { key: "scc", label: t("milk.lab.scc"), hint: t("milk.lab.sccHint"), decimal: false },
    { key: "ufc", label: t("milk.lab.ufc"), hint: t("milk.lab.ufcHint"), decimal: false },
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map((f) => (
        <div key={f.key} className="space-y-1.5 min-w-0">
          <Label htmlFor={`${idPrefix}-${f.key}`} className="text-sm">
            {f.label}
          </Label>
          <Input
            id={`${idPrefix}-${f.key}`}
            type="text"
            inputMode={f.decimal ? "decimal" : "numeric"}
            autoComplete="off"
            value={value[f.key]}
            placeholder={t("common.optional")}
            aria-invalid={!!errors[f.key]}
            onChange={(e) =>
              onChange({
                ...value,
                [f.key]: f.decimal ? normalizeDecimalInput(e.target.value) : e.target.value.replace(/\D/g, ""),
              })
            }
          />
          <p className={errors[f.key] ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {errors[f.key] ? t("milk.lab.outOfRange") : f.hint}
          </p>
        </div>
      ))}
    </div>
  );
}
