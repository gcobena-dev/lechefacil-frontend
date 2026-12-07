import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useTranslation } from "@/hooks/useTranslation";
import { normalizeDecimalInput, parseDecimal } from "@/utils/format";

/** Lab results of a delivery as typed (strings; empty = not measured). */
export interface QualityResultsValue {
  fatPct: string;
  proteinPct: string;
  scc: string;
  ufc: string;
}

export const EMPTY_QUALITY: QualityResultsValue = { fatPct: "", proteinPct: "", scc: "", ufc: "" };

const LIMITS = { fatPct: 20, proteinPct: 20, scc: 100000, ufc: 100000 } as const;

/** Range problems per field (fat/protein 0–20 %, SCC/UFC whole 0–100000). */
export function qualityErrors(v: QualityResultsValue): Partial<Record<keyof QualityResultsValue, boolean>> {
  const out: Partial<Record<keyof QualityResultsValue, boolean>> = {};
  (Object.keys(LIMITS) as (keyof QualityResultsValue)[]).forEach((k) => {
    if (!v[k].trim()) return;
    const n = parseDecimal(v[k]);
    const whole = k === "scc" || k === "ufc";
    if (!Number.isFinite(n) || n < 0 || n > LIMITS[k] || (whole && !Number.isInteger(n))) out[k] = true;
  });
  return out;
}

/** For the API: numbers, and `emptyAs` (undefined on create, null on edit) for blanks. */
export function qualityPayload<E extends undefined | null>(v: QualityResultsValue, emptyAs: E) {
  const num = (s: string) => (s.trim() ? parseDecimal(s) : emptyAs);
  return { fat_pct: num(v.fatPct), protein_pct: num(v.proteinPct), scc: num(v.scc), bacteria_ufc: num(v.ufc) };
}

export function qualityFromDelivery(d: {
  fat_pct?: string | number | null;
  protein_pct?: string | number | null;
  scc?: number | null;
  bacteria_ufc?: number | null;
}): QualityResultsValue {
  const s = (x: string | number | null | undefined) => (x == null ? "" : String(Number(x)));
  return { fatPct: s(d.fat_pct), proteinPct: s(d.protein_pct), scc: s(d.scc), ufc: s(d.bacteria_ufc) };
}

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
