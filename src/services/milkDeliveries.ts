import { apiFetch } from "./client";
import { MilkDeliveryResponse } from "./types";

export interface CreateMilkDeliveryPayload {
  date_time: string; // ISO string
  volume_l: number;
  buyer_id: string;
  notes?: string;
  /** Optional lab results; scc and bacteria_ufc in thousands/mL. */
  fat_pct?: number;
  protein_pct?: number;
  scc?: number;
  bacteria_ufc?: number;
  /**
   * Device-generated UUID, required for safe offline replay. Unlike productions,
   * deliveries have no natural key — the same buyer can receive several loads on
   * the same day — so without this a retry would silently duplicate one.
   */
  client_request_id?: string;
}

export async function listMilkDeliveries(params?: {
  date_from?: string;
  date_to?: string;
  buyer_id?: string | null;
}) {
  return apiFetch<MilkDeliveryResponse[]>("/api/v1/milk-deliveries/", {
    withAuth: true,
    withTenant: true,
    query: {
      date_from: params?.date_from,
      date_to: params?.date_to,
      buyer_id: params?.buyer_id ?? undefined,
    },
  });
}

export async function createMilkDelivery(
  payload: CreateMilkDeliveryPayload,
  scope: { tenantId?: string } = {}
) {
  return apiFetch<MilkDeliveryResponse>("/api/v1/milk-deliveries/", {
    method: "POST",
    withAuth: true,
    withTenant: true,
    tenantId: scope.tenantId,
    body: payload,
  });
}

export async function updateMilkDelivery(
  id: string,
  payload: {
    version: number;
    volume_l?: number;
    notes?: string;
    /** null clears a result. */
    fat_pct?: number | null;
    protein_pct?: number | null;
    scc?: number | null;
    bacteria_ufc?: number | null;
  }
) {
  return apiFetch<MilkDeliveryResponse>(`/api/v1/milk-deliveries/${id}`, {
    method: "PUT",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}

export async function deleteMilkDelivery(id: string) {
  return apiFetch<void>(`/api/v1/milk-deliveries/${id}`, {
    method: "DELETE",
    withAuth: true,
    withTenant: true,
  });
}

/** Litres come as decimal strings ("12.50"); read them with Number(). */
type Liters = number | string;

export interface ReconciliationRow {
  date: string;
  produced: Liters;
  discarded_withdrawal: Liters;
  sellable: Liters;
  delivered: Liters;
  /** sellable − delivered: above 0 is sellable milk that was not delivered. */
  difference: Liters;
  /** Money ($ decimal strings): delivered, quality bonus/penalty, and both. */
  delivered_amount?: Liters;
  quality_adjustment?: Liters;
  delivered_amount_with_quality?: Liters;
}

export interface ReconciliationResponse {
  date_from: string;
  date_to: string;
  days: ReconciliationRow[];
  totals: Omit<ReconciliationRow, "date">;
}

/** Produced vs discarded (withdrawal) vs delivered, day by day (max 366 days). */
export async function getMilkReconciliation(params: { date_from: string; date_to: string }) {
  return apiFetch<ReconciliationResponse>("/api/v1/milk-deliveries/reconciliation", {
    withAuth: true,
    withTenant: true,
    query: params,
  });
}
