import { apiFetch } from "./client";
import type { UdderClassification } from "./types";

export type UdderQuarter = "AI" | "AD" | "PI" | "PD";
/** CMT score: N negative, T trace (still negative), 1/2/3 positive. */
export type CmtScore = "N" | "T" | "1" | "2" | "3";
export type UdderMethod = "CMT" | "CCS";

export const QUARTERS: UdderQuarter[] = ["AI", "AD", "PI", "PD"];
export const CMT_SCORES: CmtScore[] = ["N", "T", "1", "2", "3"];

export interface UdderTest {
  id: string;
  animal_id: string;
  tested_on: string;
  method: UdderMethod;
  quarters: Partial<Record<UdderQuarter, CmtScore | null>>;
  /** Somatic cell count, thousands per mL. */
  scc: number | null;
  notes: string | null;
  positive: boolean;
  positive_quarters: UdderQuarter[];
  recorded_by?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
}

export interface UdderTestPayload {
  animal_id: string;
  tested_on: string;
  method: UdderMethod;
  quarters: Partial<Record<UdderQuarter, CmtScore | null>>;
  scc?: number | null;
  notes?: string | null;
}

export interface AnimalUdderTests {
  animal_id: string;
  classification: UdderClassification | null;
  items: UdderTest[];
}

export interface HerdUdderItem {
  animal: { id: string; tag: string; name?: string | null };
  classification: UdderClassification;
  last_test: UdderTest;
  tests_count: number;
}

export interface HerdUdderResponse {
  date: string;
  summary: Record<UdderClassification, number>;
  total: number;
  items: HerdUdderItem[];
}

const opts = { withAuth: true, withTenant: true } as const;

export function listAnimalUdderTests(animalId: string) {
  return apiFetch<AnimalUdderTests>(`/api/v1/animals/${animalId}/udder-tests`, opts);
}

export function listHerdUdder(params: { date?: string; classification?: UdderClassification[] } = {}) {
  return apiFetch<HerdUdderResponse>("/api/v1/udder-tests", {
    ...opts,
    query: {
      date: params.date,
      classification: params.classification?.length ? params.classification.join(",") : undefined,
    },
  });
}

export function createUdderTest(payload: UdderTestPayload) {
  return apiFetch<UdderTest>("/api/v1/udder-tests", { ...opts, method: "POST", body: payload });
}

export function deleteUdderTest(id: string) {
  return apiFetch<void>(`/api/v1/udder-tests/${id}`, { ...opts, method: "DELETE" });
}
