import { apiFetch } from "./client";
import type { HealthEventType } from "./healthRecords";

export type ProtocolScope = "ALL" | "FEMALES" | "LOT";

export interface HealthProtocol {
  id: string;
  name: string;
  event_type: HealthEventType;
  product: string | null;
  interval_days: number;
  scope: ProtocolScope;
  lot_id: string | null;
  min_age_months: number | null;
  max_age_months: number | null;
  withdrawal_days: number | null;
  active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface HealthProtocolPayload {
  name: string;
  event_type: HealthEventType;
  product?: string | null;
  interval_days: number;
  scope: ProtocolScope;
  lot_id?: string | null;
  min_age_months?: number | null;
  max_age_months?: number | null;
  withdrawal_days?: number | null;
  active?: boolean;
  notes?: string | null;
}

export type ProtocolDueStatus = "OVERDUE" | "DUE" | "UPCOMING";

export interface ProtocolDueItem {
  protocol_id: string;
  protocol_name: string;
  event_type: HealthEventType;
  product: string | null;
  animal: { id: string; tag: string; name?: string | null };
  due_date: string;
  days_until: number;
  last_applied_on: string | null;
  first_time: boolean;
  status: ProtocolDueStatus;
}

export interface ProtocolDueResponse {
  date: string;
  within_days: number;
  total: number;
  items: ProtocolDueItem[];
}

const opts = { withAuth: true, withTenant: true } as const;

export function listHealthProtocols(includeInactive = false) {
  return apiFetch<HealthProtocol[]>("/api/v1/health-protocols", {
    ...opts,
    query: { include_inactive: includeInactive || undefined },
  });
}

export function getHealthProtocol(id: string) {
  return apiFetch<HealthProtocol>(`/api/v1/health-protocols/${id}`, opts);
}

export function createHealthProtocol(payload: HealthProtocolPayload) {
  return apiFetch<HealthProtocol>("/api/v1/health-protocols", { ...opts, method: "POST", body: payload });
}

export function updateHealthProtocol(id: string, payload: Partial<HealthProtocolPayload>) {
  return apiFetch<HealthProtocol>(`/api/v1/health-protocols/${id}`, { ...opts, method: "PUT", body: payload });
}

/** Soft delete (ADMIN): records that applied it keep their protocol_id. */
export function deleteHealthProtocol(id: string) {
  return apiFetch<void>(`/api/v1/health-protocols/${id}`, { ...opts, method: "DELETE" });
}

/** Animals due for a protocol up to `date + within_days` (overdue included). */
export function listProtocolsDue(params: { date?: string; within_days?: number; protocol_id?: string } = {}) {
  return apiFetch<ProtocolDueResponse>("/api/v1/health-protocols/due", { ...opts, query: params });
}
