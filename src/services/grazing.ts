import { apiFetch } from "./client";

/** Potreraje: pasture paid per animal per month, or a plot leased for a period. */
export type GrazingKind = "PER_HEAD" | "LEASE";

export interface GrazingContract {
  id: string;
  kind: GrazingKind;
  name: string;
  start_date: string;
  end_date: string | null;
  /** Decimal strings. */
  rate_per_head: string | null;
  total_amount: string | null;
  notes: string | null;
  active: boolean;
  heads_today: number;
  cost_this_month: string;
  monthly_lease: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface GrazingContractPayload {
  kind: GrazingKind;
  name: string;
  start_date: string;
  end_date?: string | null;
  rate_per_head?: number | null;
  total_amount?: number | null;
  notes?: string | null;
}

export interface GrazingStay {
  id: string;
  animal_id: string;
  tag: string | null;
  name: string | null;
  start_date: string;
  end_date: string | null;
}

const opts = { withAuth: true, withTenant: true } as const;

export const listGrazingContracts = () => apiFetch<GrazingContract[]>("/api/v1/grazing-contracts", opts);

export const createGrazingContract = (body: GrazingContractPayload) =>
  apiFetch<GrazingContract>("/api/v1/grazing-contracts", { ...opts, method: "POST", body });

export const updateGrazingContract = (id: string, body: Partial<Omit<GrazingContractPayload, "kind">>) =>
  apiFetch<GrazingContract>(`/api/v1/grazing-contracts/${id}`, { ...opts, method: "PUT", body });

export const deleteGrazingContract = (id: string) =>
  apiFetch<void>(`/api/v1/grazing-contracts/${id}`, { ...opts, method: "DELETE" });

export const listGrazingStays = (contractId: string) =>
  apiFetch<GrazingStay[]>(`/api/v1/grazing-contracts/${contractId}/animals`, opts);

export const addGrazingStays = (contractId: string, body: { animal_ids: string[]; start_date: string }) =>
  apiFetch<{ added: number; already_there: number }>(`/api/v1/grazing-contracts/${contractId}/animals`, {
    ...opts,
    method: "POST",
    body,
  });

export const exitGrazingStays = (contractId: string, body: { stay_ids: string[]; end_date: string }) =>
  apiFetch<void>(`/api/v1/grazing-contracts/${contractId}/animals/exit`, { ...opts, method: "POST", body });

export const deleteGrazingStay = (contractId: string, stayId: string) =>
  apiFetch<void>(`/api/v1/grazing-contracts/${contractId}/animals/${stayId}`, { ...opts, method: "DELETE" });
