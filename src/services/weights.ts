import { apiFetch } from "./client";

export const WEIGHT_METHODS = ["BALANZA", "CINTA", "ESTIMADO"] as const;
export type WeightMethod = (typeof WEIGHT_METHODS)[number];

export interface AnimalWeight {
  id: string;
  animal_id: string;
  date: string;
  weight_kg: number;
  method: WeightMethod;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

/** Daily gain, computed live by the API (null with fewer than 2 weighings). */
export interface WeightGain {
  count: number;
  last_weight_kg: number | null;
  last_weight_date: string | null;
  adg_last_kg_day: number | null;
  adg_period_kg_day: number | null;
  first_weight_date: string | null;
}

export function listAnimalWeights(animalId: string) {
  return apiFetch<{ animal_id: string; gain: WeightGain; items: AnimalWeight[] }>(
    `/api/v1/animals/${animalId}/weights`,
    { withAuth: true, withTenant: true }
  );
}

export interface WeightPayload {
  date: string;
  weight_kg: number;
  method: WeightMethod;
  notes?: string | null;
}

export function createAnimalWeight(animalId: string, body: WeightPayload) {
  return apiFetch<AnimalWeight>(`/api/v1/animals/${animalId}/weights`, {
    method: "POST",
    withAuth: true,
    withTenant: true,
    body,
  });
}

export function updateAnimalWeight(animalId: string, weightId: string, body: Partial<WeightPayload>) {
  return apiFetch<AnimalWeight>(`/api/v1/animals/${animalId}/weights/${weightId}`, {
    method: "PUT",
    withAuth: true,
    withTenant: true,
    body,
  });
}

export function deleteAnimalWeight(animalId: string, weightId: string) {
  return apiFetch<void>(`/api/v1/animals/${animalId}/weights/${weightId}`, {
    method: "DELETE",
    withAuth: true,
    withTenant: true,
  });
}

/* ---------- Breeding readiness minimums (farm setting) ---------- */

export interface BreedingSettings {
  min_breeding_age_months: number;
  /** Decimal (string from the API). */
  min_breeding_weight_kg: number | string;
}

export function getBreedingSettings() {
  return apiFetch<BreedingSettings>("/api/v1/settings/breeding", { withAuth: true, withTenant: true });
}

export function updateBreedingSettings(body: Partial<{ min_breeding_age_months: number; min_breeding_weight_kg: number }>) {
  return apiFetch<BreedingSettings>("/api/v1/settings/breeding", {
    method: "PUT",
    withAuth: true,
    withTenant: true,
    body,
  });
}
