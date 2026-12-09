import { apiFetch } from "./client";

/** Offspring and ancestry, read live from each animal's dam / sire. */
export type ParentKind = "animal" | "catalog" | "external";

export interface ParentRef {
  kind: ParentKind;
  id: string | null;
  label: string;
}

export interface OffspringItem {
  id: string;
  tag: string;
  name: string | null;
  sex: string | null;
  birth_date: string | null;
  status_code: string | null;
  status: string | null;
  /** How the parent asked about relates to this animal. */
  via: "DAM" | "SIRE";
  other_parent: ParentRef | null;
  /** Its own offspring: the next generation. */
  children: number;
}

export interface OffspringSummary {
  total: number;
  females: number;
  males: number;
  in_herd: number;
  sold: number;
  dead: number;
  culled: number;
  grandchildren: number;
}

export interface OffspringResponse {
  summary: OffspringSummary;
  items: OffspringItem[];
}

export interface AncestorNode extends ParentRef {
  /** A catalog bull born in the herd. */
  animal_id?: string | null;
  dam: AncestorNode | null;
  sire: AncestorNode | null;
}

export interface AncestryResponse {
  dam: AncestorNode | null;
  sire: AncestorNode | null;
}

export type SkipReason =
  | "not_found"
  | "already_linked"
  | "would_loop"
  | "has_other_parent"
  | "born_before_parent"
  | "changed_meanwhile";

export interface LinkOffspringResponse {
  linked: number;
  skipped: { animal_id: string; reason: SkipReason }[];
}

/** Whose offspring: a herd animal (cow or bull) or a bull of the reproduction catalog. */
export type GenealogyParent = { kind: "animal"; id: string } | { kind: "catalog"; id: string };

export const offspringKey = (p: GenealogyParent) => ["genealogy", "offspring", p.kind, p.id] as const;

const base = (p: GenealogyParent) =>
  p.kind === "animal" ? `/api/v1/animals/${p.id}/offspring` : `/api/v1/reproduction/sires/${p.id}/offspring`;

export function getOffspring(p: GenealogyParent) {
  return apiFetch<OffspringResponse>(base(p), { withAuth: true, withTenant: true });
}

export function getAncestry(animalId: string) {
  return apiFetch<AncestryResponse>(`/api/v1/animals/${animalId}/ancestry`, { withAuth: true, withTenant: true });
}

export function linkOffspring(p: GenealogyParent, animalIds: string[]) {
  return apiFetch<LinkOffspringResponse>(base(p), {
    method: "POST",
    withAuth: true,
    withTenant: true,
    body: { animal_ids: animalIds },
  });
}

export function unlinkOffspring(p: GenealogyParent, childId: string) {
  return apiFetch<void>(`${base(p)}/${childId}`, { method: "DELETE", withAuth: true, withTenant: true });
}

export interface SiblingItem extends OffspringItem {
  relation: "FULL" | "MATERNAL" | "PATERNAL";
}

export function getSiblings(animalId: string) {
  return apiFetch<{ items: SiblingItem[] }>(`/api/v1/animals/${animalId}/siblings`, {
    withAuth: true,
    withTenant: true,
  });
}

export interface DaughterProduction {
  id: string;
  tag: string;
  name: string | null;
  milking_days: number;
  avg_liters: number;
  /** The rest of the herd at her same lactation stages. */
  expected_liters: number;
  /** avg / expected - 1: 0.12 = 12 % more than the herd. */
  index: number;
  last_dim: number;
  first_lactation: boolean;
}

export interface ProgenyProduction {
  date_from: string;
  date_to: string;
  daughters_with_data: number;
  avg_liters: number | null;
  expected_liters: number | null;
  index: number | null;
  low_confidence: boolean;
  herd_avg_liters: number | null;
  min_milking_days: number;
  daughters: DaughterProduction[];
}

export function getProgenyProduction(p: GenealogyParent) {
  return apiFetch<ProgenyProduction>(`${base(p)}/production`, { withAuth: true, withTenant: true });
}

export type ProgenyMetricKey =
  | "semen_conception"
  | "pregnancy_loss"
  | "heifer_conception"
  | "cow_conception"
  | "days_open"
  | "age_first_calving_months"
  | "still_in_herd";

export interface ProgenyMetric {
  key: ProgenyMetricKey;
  /** The bull's own services, or his (or a cow's) daughters. */
  group: "services" | "daughters";
  better: "lower" | "higher" | "neutral";
  value: number | null;
  /** Animals (or services / pregnancies) behind `value`. */
  n: number;
  herd_value: number | null;
  herd_n: number;
  low_confidence: boolean;
  /**
   * semen_conception: { services, conceived, pending }
   * pregnancy_loss: { total, calved, lost, ongoing, unknown }
   * still_in_herd: { sold, culled, dead }
   */
  detail: Record<string, number> | null;
}

export function getProgenyMetrics(p: GenealogyParent) {
  return apiFetch<{ metrics: ProgenyMetric[] }>(`${base(p)}/metrics`, { withAuth: true, withTenant: true });
}

export interface SireReportRow {
  label: string;
  sire_catalog_id: string | null;
  animal_id: string | null;
  offspring: number;
  daughters: number;
  milk: {
    daughters_with_data: number;
    avg_liters: number | null;
    expected_liters: number | null;
    index: number | null;
    low_confidence: boolean;
  } | null;
  metrics: ProgenyMetric[];
}

export interface SiresReport {
  min_n: number;
  /** The whole herd's own figures. */
  herd: ProgenyMetric[];
  rows: SireReportRow[];
}

export function getSiresReport() {
  return apiFetch<SiresReport>("/api/v1/reproduction/sires/daughters-report", { withAuth: true, withTenant: true });
}
