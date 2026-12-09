import { apiFetch } from "./client";
import { downloadXlsx } from "./download";

export const COST_CATEGORIES = ["ALIMENTO", "VETERINARIO", "MANO_DE_OBRA", "OTRO"] as const;
export type CostCategory = (typeof COST_CATEGORIES)[number];

export interface FarmCost {
  id: string;
  date: string;
  category: CostCategory;
  /** Decimal string. */
  amount: string | number;
  lot_id: string | null;
  lot_name: string | null;
  description: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface FarmCostFilters {
  date_from?: string;
  date_to?: string;
  category?: CostCategory[];
  lot_id?: string;
  limit?: number;
  offset?: number;
}

export function listFarmCosts(f: FarmCostFilters = {}) {
  return apiFetch<{ items: FarmCost[]; total: number; total_amount: string | number; limit: number; offset: number }>(
    "/api/v1/farm-costs",
    {
      withAuth: true,
      withTenant: true,
      query: {
        date_from: f.date_from,
        date_to: f.date_to,
        category: f.category?.length ? f.category.join(",") : undefined,
        lot_id: f.lot_id,
        limit: f.limit,
        offset: f.offset,
      },
    }
  );
}

export interface FarmCostPayload {
  date: string;
  category: CostCategory;
  amount: number;
  lot_id?: string | null;
  description?: string | null;
}

export function createFarmCost(body: FarmCostPayload) {
  return apiFetch<FarmCost>("/api/v1/farm-costs", { method: "POST", withAuth: true, withTenant: true, body });
}

export function updateFarmCost(id: string, body: Partial<FarmCostPayload>) {
  return apiFetch<FarmCost>(`/api/v1/farm-costs/${id}`, { method: "PUT", withAuth: true, withTenant: true, body });
}

export function deleteFarmCost(id: string) {
  return apiFetch<void>(`/api/v1/farm-costs/${id}`, { method: "DELETE", withAuth: true, withTenant: true });
}

/* ---------- Margin report ---------- */

export interface MarginLine {
  key: string;
  label: string;
  income: number;
  income_source: "deliveries" | "production_estimate" | "mixed";
  quality_adjustment: number;
  liters: number;
  feed_cost: number;
  other_costs: number;
  total_costs: number;
  /** Potreraje is accrued from the grazing contracts, not recorded as an expense. */
  costs_by_category: Record<CostCategory, number> & { POTRERAJE?: number };
  iofc: number;
  margin: number;
  iofc_per_liter: number | null;
  milking_cow_days: number;
  iofc_per_cow_day: number | null;
  lots?: MarginLine[];
}

export interface MarginReport {
  period_from: string;
  period_to: string;
  months: MarginLine[];
  totals: MarginLine;
}

export function getMarginReport(params: { date_from: string; date_to: string }) {
  return apiFetch<MarginReport>("/api/v1/reports/margin", { withAuth: true, withTenant: true, query: params });
}

export function downloadMarginXlsx(params: { date_from: string; date_to: string }) {
  return downloadXlsx("/api/v1/reports/margin", {
    query: { ...params, format: "xlsx" },
    fallbackName: "margen.xlsx",
  });
}
