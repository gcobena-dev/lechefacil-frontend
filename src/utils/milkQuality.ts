import type { QualityRules, QualityTier } from "@/services/types";
import { parseDecimal } from "@/utils/format";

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


export interface TierForm {
  max: string;
  adjustment: string;
}

/** The rules as typed (strings), so half-written numbers are not lost. */
export interface QualityRulesForm {
  fatBase: string;
  fatBonus: string;
  proteinBase: string;
  proteinBonus: string;
  scc: TierForm[];
  ufc: TierForm[];
}

export const EMPTY_RULES_FORM: QualityRulesForm = {
  fatBase: "",
  fatBonus: "",
  proteinBase: "",
  proteinBonus: "",
  scc: [],
  ufc: [],
};

const str = (v: number | null | undefined) => (v == null ? "" : String(v));

export function rulesToForm(r: QualityRules | null | undefined): QualityRulesForm {
  if (!r) return EMPTY_RULES_FORM;
  const tiers = (ts: QualityTier[] | undefined) =>
    (ts ?? []).map((t) => ({ max: str(t.max), adjustment: str(t.adjustment_per_liter) }));
  return {
    fatBase: str(r.fat_base_pct),
    fatBonus: str(r.fat_bonus_per_tenth),
    proteinBase: str(r.protein_base_pct),
    proteinBonus: str(r.protein_bonus_per_tenth),
    scc: tiers(r.scc_tiers),
    ufc: tiers(r.ufc_tiers),
  };
}

/** Problem in words (locale key), or null when the rules can be saved. */
export function rulesError(f: QualityRulesForm): string | null {
  const bad = (s: string, min: number, max: number) => {
    if (!s.trim()) return false;
    const n = parseDecimal(s);
    return !Number.isFinite(n) || n < min || n > max;
  };
  if (bad(f.fatBase, 0, 20) || bad(f.proteinBase, 0, 20)) return "milk.qualityRules.errorBase";
  if (bad(f.fatBonus, -1, 1) || bad(f.proteinBonus, -1, 1)) return "milk.qualityRules.errorBonus";
  for (const tiers of [f.scc, f.ufc]) {
    const maxes = tiers.filter((t) => t.max.trim()).map((t) => Number(t.max));
    if (maxes.some((m) => !Number.isInteger(m) || m < 0)) return "milk.qualityRules.errorTierMax";
    if (new Set(maxes).size !== maxes.length) return "milk.qualityRules.errorTierRepeated";
    if (tiers.filter((t) => !t.max.trim()).length > 1) return "milk.qualityRules.errorTierOpen";
    if (tiers.some((t) => !t.adjustment.trim() || bad(t.adjustment, -10, 10))) return "milk.qualityRules.errorTierAdjustment";
  }
  return null;
}

export function formToRules(f: QualityRulesForm): QualityRules {
  const num = (s: string) => (s.trim() ? parseDecimal(s) : null);
  const tiers = (ts: TierForm[]): QualityTier[] =>
    ts.map((t) => ({ max: t.max.trim() ? Number(t.max) : null, adjustment_per_liter: parseDecimal(t.adjustment) }));
  return {
    fat_base_pct: num(f.fatBase),
    fat_bonus_per_tenth: num(f.fatBonus),
    protein_base_pct: num(f.proteinBase),
    protein_bonus_per_tenth: num(f.proteinBonus),
    scc_tiers: tiers(f.scc),
    ufc_tiers: tiers(f.ufc),
  };
}

