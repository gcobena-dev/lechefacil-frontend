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
  date_from?: string; // YYYY-MM-DD, inclusive
  date_to?: string; // YYYY-MM-DD, inclusive
  event_type?: HealthEventType;
  animal_id?: string;
}

/** Animal fields the herd list needs next to each record. */
export interface HealthRecordAnimal {
  id: string;
  tag: string;
  name?: string | null;
}

export interface HerdHealthRecord extends HealthRecordResponse {
  animal?: HealthRecordAnimal | null;
}

/** YYYY-MM-DD of an ISO datetime, in the device's local time. */
function localDay(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function matchesFilters(r: HealthRecordResponse, f: HerdHealthFilters): boolean {
  const day = localDay(r.occurred_at);
  if (f.date_from && day < f.date_from) return false;
  if (f.date_to && day > f.date_to) return false;
  if (f.event_type && r.event_type !== f.event_type) return false;
  if (f.animal_id && r.animal_id !== f.animal_id) return false;
  return true;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

/**
 * Health records of the whole herd, newest first.
 *
 * The API only lists records per animal (`/animals/{id}/health`), so the list
 * is put together from every animal of the farm (sold and dead included: their
 * history still counts), a few requests at a time. Do not probe for a herd-wide
 * route: unknown API paths answer 401, which the client treats as an expired
 * session and logs the user out.
 */
export async function listHerdHealthRecords(
  filters: HerdHealthFilters = {}
): Promise<HerdHealthRecord[]> {
  const { listAnimals } = await import("./animals");
  const animals: HealthRecordAnimal[] = [];
  if (filters.animal_id) {
    const { getAnimal } = await import("./animals");
    const a = await getAnimal(filters.animal_id);
    animals.push({ id: a.id, tag: a.tag, name: a.name });
  } else {
    const pageSize = 100;
    for (let page = 1; ; page++) {
      const res = await listAnimals({ page, limit: pageSize });
      animals.push(...(res.items ?? []).map((a) => ({ id: a.id, tag: a.tag, name: a.name })));
      const total = res.total ?? animals.length;
      if (!res.items?.length || animals.length >= total) break;
    }
  }

  const perAnimal = await mapWithConcurrency(animals, 6, async (animal) => {
    const res = await listHealthRecords(animal.id, { limit: 500 });
    return res.items
      .filter((r) => matchesFilters(r, filters))
      .map((r) => ({ ...r, animal }));
  });

  return perAnimal
    .flat()
    .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime());
}
