import type { ReportRequest } from "@/services/reports";

/** Which animals a production or animals report covers. */
export interface AnimalFilterValues {
  animal_ids: string[];
  labels: string[];
  breed_ids: string[];
  lot_ids: string[];
  status_ids: string[];
  include_inactive: boolean;
}

export type ListKey = Exclude<keyof AnimalFilterValues, "include_inactive">;

export const NO_ANIMAL_FILTERS: AnimalFilterValues = {
  animal_ids: [],
  labels: [],
  breed_ids: [],
  lot_ids: [],
  status_ids: [],
  include_inactive: false,
};

/** The `filters` part of a report request (empty lists left out). */
export function toRequestFilters(f: AnimalFilterValues): ReportRequest["filters"] {
  const list = (v: string[]) => (v.length ? v : undefined);
  return {
    animal_ids: list(f.animal_ids),
    labels: list(f.labels),
    breed_ids: list(f.breed_ids),
    lot_ids: list(f.lot_ids),
    status_ids: list(f.status_ids),
    include_inactive: f.include_inactive,
  };
}

export const LISTS: { key: ListKey; labelKey: string }[] = [
  { key: "animal_ids", labelKey: "reports.selectAnimals" },
  { key: "labels", labelKey: "reports.filterLabels" },
  { key: "lot_ids", labelKey: "reports.filterLots" },
  { key: "breed_ids", labelKey: "reports.filterBreeds" },
  { key: "status_ids", labelKey: "reports.filterStatuses" },
];

export function countAnimalFilters(f: AnimalFilterValues): number {
  return LISTS.reduce((n, { key }) => n + f[key].length, 0) + (f.include_inactive ? 1 : 0);
}
