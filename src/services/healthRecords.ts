import { downloadXlsx } from "./download";
import { apiFetch } from "./client";

export interface HealthRecordResponse {
  id: string;
  tenant_id: string;
  animal_id: string;
  event_type: "VACCINATION" | "TREATMENT" | "VET_OBSERVATION" | "EMERGENCY";
  occurred_at: string;
  veterinarian?: string | null;
  cost?: number | null;
  notes?: string | null;
  vaccine_name?: string | null;
  next_dose_date?: string | null;
  medication?: string | null;
  duration_days?: number | null;
  withdrawal_days?: number | null;
  withdrawal_until?: string | null;
  protocol_id?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface HealthRecordListResponse {
  items: HealthRecordResponse[];
  total: number;
  limit: number;
  offset: number;
}

export interface CreateHealthRecordPayload {
  event_type: "VACCINATION" | "TREATMENT" | "VET_OBSERVATION" | "EMERGENCY";
  occurred_at: string; // ISO datetime
  veterinarian?: string | null;
  cost?: number | null;
  notes?: string | null;
  vaccine_name?: string | null;
  next_dose_date?: string | null; // YYYY-MM-DD
  medication?: string | null;
  duration_days?: number | null;
  withdrawal_days?: number | null;
  /** Health protocol this application belongs to. */
  protocol_id?: string | null;
}

export interface UpdateHealthRecordPayload {
  occurred_at?: string;
  veterinarian?: string | null;
  cost?: number | null;
  notes?: string | null;
  vaccine_name?: string | null;
  next_dose_date?: string | null;
  medication?: string | null;
  duration_days?: number | null;
  withdrawal_days?: number | null;
}

export async function listHealthRecords(
  animalId: string,
  params?: { limit?: number; offset?: number }
) {
  return apiFetch<HealthRecordListResponse>(
    `/api/v1/animals/${animalId}/health`,
    {
      withAuth: true,
      withTenant: true,
      query: {
        limit: params?.limit,
        offset: params?.offset,
      },
    }
  );
}

export async function getHealthRecord(animalId: string, recordId: string) {
  return apiFetch<HealthRecordResponse>(
    `/api/v1/animals/${animalId}/health/${recordId}`,
    {
      withAuth: true,
      withTenant: true,
    }
  );
}

export async function createHealthRecord(
  animalId: string,
  payload: CreateHealthRecordPayload
) {
  return apiFetch<HealthRecordResponse>(`/api/v1/animals/${animalId}/health`, {
    method: "POST",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}

export async function updateHealthRecord(
  animalId: string,
  recordId: string,
  payload: UpdateHealthRecordPayload
) {
  return apiFetch<HealthRecordResponse>(
    `/api/v1/animals/${animalId}/health/${recordId}`,
    {
      method: "PUT",
      withAuth: true,
      withTenant: true,
      body: payload,
    }
  );
}

export async function deleteHealthRecord(animalId: string, recordId: string) {
  return apiFetch<void>(`/api/v1/animals/${animalId}/health/${recordId}`, {
    method: "DELETE",
    withAuth: true,
    withTenant: true,
  });
}

export type HealthEventType = HealthRecordResponse["event_type"];

export interface HerdHealthFilters {
  date_from?: string; // YYYY-MM-DD, inclusive (event day, Ecuador)
  date_to?: string; // YYYY-MM-DD, inclusive
  event_type?: HealthEventType;
  animal_id?: string;
  /** Only records that keep their animal in milk withdrawal today. */
  in_withdrawal?: boolean;
  limit?: number; // ≤ 1000
  offset?: number;
}

/** Animal fields the herd list needs next to each record. */
export interface HealthRecordAnimal {
  id: string;
  tag: string;
  name?: string | null;
}

export interface HerdHealthRecord extends HealthRecordResponse {
  animal?: HealthRecordAnimal | null;
  /** Computed by the API for today. */
  in_withdrawal?: boolean;
}

export interface HerdHealthListResponse {
  items: HerdHealthRecord[];
  total: number;
  limit: number;
  offset: number;
}

/** Health records of the whole herd, newest first, filtered on the server. */
export async function listHerdHealthRecords(
  filters: HerdHealthFilters = {}
): Promise<HerdHealthListResponse> {
  return apiFetch<HerdHealthListResponse>("/api/v1/health-records", {
    withAuth: true,
    withTenant: true,
    query: {
      date_from: filters.date_from,
      date_to: filters.date_to,
      event_type: filters.event_type,
      animal_id: filters.animal_id,
      in_withdrawal: filters.in_withdrawal || undefined,
      limit: filters.limit,
      offset: filters.offset,
    },
  });
}

/** Every record matching the filters (no paging) as an Excel file. */
export function exportHerdHealthRecordsXlsx(filters: Omit<HerdHealthFilters, "limit" | "offset"> = {}) {
  return downloadXlsx("/api/v1/health-records", {
    query: {
      date_from: filters.date_from,
      date_to: filters.date_to,
      event_type: filters.event_type,
      animal_id: filters.animal_id,
      in_withdrawal: filters.in_withdrawal || undefined,
      format: "xlsx",
    },
    fallbackName: "salud.xlsx",
  });
}

/** Every record matching the filters (pages of 1000). */
export async function listAllHerdHealthRecords(
  filters: Omit<HerdHealthFilters, "limit" | "offset"> = {}
): Promise<HerdHealthRecord[]> {
  const limit = 1000;
  const out: HerdHealthRecord[] = [];
  for (let offset = 0; ; offset += limit) {
    const res = await listHerdHealthRecords({ ...filters, limit, offset });
    out.push(...res.items);
    if (res.items.length < limit || out.length >= res.total) break;
  }
  return out;
}

export interface BulkHealthRecordPayload extends CreateHealthRecordPayload {
  animal_ids?: string[];
  /** Every active animal of the lot. */
  lot_id?: string | null;
}

/**
 * Same health event for many animals at once (all or nothing). A 422 carries
 * `details.invalid_animals: [{animal_id, message: not_found|inactive}]`.
 */
export async function createHealthRecordsBulk(payload: BulkHealthRecordPayload) {
  return apiFetch<{ created: number; items: HealthRecordResponse[] }>(
    "/api/v1/health-records/bulk",
    { method: "POST", withAuth: true, withTenant: true, body: payload }
  );
}
