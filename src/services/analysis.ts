import { apiFetch } from "./client";

/* ---------- Extended reproduction KPIs ---------- */

export interface AvgDays {
  avg_days: number | null;
  count: number;
}

export interface ConceptionGroup {
  /** sire_catalog_id or normalized technician; null when not recorded. */
  key: string | null;
  label: string;
  services: number;
  confirmed: number;
  rate_pct: number | null;
}

export interface RateSummary {
  value_pct: number | null;
  eligible: number;
  /** Bred (heat detection) or pregnant (pregnancy rate). */
  count: number;
  cycles: number;
}

export interface HeatCycle {
  start: string;
  end: string;
  eligible: number;
  bred: number;
  pregnant: number;
  counts_for_pregnancy_rate: boolean;
}

export interface ExtendedReproductionKPIs {
  date_from: string;
  date_to: string;
  vwp_days: number;
  calving_interval: AvgDays;
  days_open: AvgDays;
  services_per_conception: { value: number | null; services: number; conceptions: number };
  conception_rate_pct: number | null;
  conception_by_sire: ConceptionGroup[];
  conception_by_technician: ConceptionGroup[];
  heat_detection_rate: RateSummary;
  pregnancy_rate_21d: RateSummary;
  cycles: HeatCycle[];
}

export function getExtendedReproductionKPIs(params: {
  date_from: string;
  date_to: string;
  vwp_days?: number;
}) {
  return apiFetch<ExtendedReproductionKPIs>("/api/v1/dashboard/reproduction-kpis/extended", {
    withAuth: true,
    withTenant: true,
    query: params,
  });
}

/* ---------- Lactation curve ---------- */

export type ProjectionMethod = "actual" | "wood" | "extension" | "none";
export type ProjectionConfidence = "high" | "medium" | "low" | null;

export interface LactationCurvePoint {
  date: string;
  dim: number;
  liters: number;
  sellable_liters: number;
  discarded_liters: number;
  fitted_liters: number | null;
}

export interface LactationCurve {
  lactation_id: string;
  animal_id: string;
  number: number;
  start_date: string;
  end_date: string | null;
  status: string;
  current_dim: number | null;
  recorded_days: number;
  total_liters: number;
  sellable_liters: number;
  discarded_liters: number;
  average_daily_liters: number | null;
  peak: { date: string; dim: number; liters: number } | null;
  projection_305: {
    liters: number | null;
    method: ProjectionMethod;
    confidence: ProjectionConfidence;
    wood: { a: number; b: number; c: number; r2: number; peak_dim: number } | null;
  };
  points: LactationCurvePoint[];
  fitted_curve: { dim: number; liters: number }[];
}

export function getLactationCurve(lactationId: string) {
  return apiFetch<LactationCurve>(`/api/v1/lactations/${lactationId}/curve`, {
    withAuth: true,
    withTenant: true,
  });
}

/* ---------- Low producers ---------- */

export interface LowProducer {
  rank: number;
  animal_id: string;
  tag: string;
  name: string | null;
  lactation_id: string | null;
  lactation_number: number | null;
  days_in_milk: number;
  repro_status: string | null;
  recent_avg_liters: number;
  recent_days: number;
  peer_avg_liters: number;
  peers: number;
  peer_scope: "similar_dim" | "herd";
  ratio: number;
  change_pct: number;
  projected_305: number | null;
  projection_method: ProjectionMethod | null;
  reason: string;
}

export function getLowProducers(params: { date?: string; limit?: number } = {}) {
  return apiFetch<{ date: string; total: number; items: LowProducer[] }>(
    "/api/v1/dashboard/low-producers",
    { withAuth: true, withTenant: true, query: params }
  );
}
