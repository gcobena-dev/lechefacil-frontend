import { downloadXlsx } from "./download";
import { apiFetch } from "./client";
import {
  AnimalSummary,
  AnimalResponse,
  AnimalsListResponse,
  AnimalStatusResponse,
  AnimalPhotoUploadResponse,
  AnimalPhotoResponse,
} from "./types";

export interface ListAnimalsParams {
  cursor?: string;
  limit?: number;
  offset?: number;
  page?: number;
  q?: string;
  status_codes?: string;
  sort_by?: string;
  sort_dir?: "asc" | "desc";
  breed_ids?: string[];
  lot_ids?: string[];
  sex?: string[];
  labels?: string[];
  in_milk_withdrawal?: boolean;
  /** Reproductive statuses (computed live by the API). */
  repro_status?: string[];
}

function animalsQuery(params?: ListAnimalsParams) {
  const csv = (a?: string[]) => (a && a.length ? a.join(",") : undefined);
  return {
    cursor: params?.cursor,
    limit: params?.limit,
    offset: params?.offset,
    page: params?.page,
    q: params?.q,
    status_codes: params?.status_codes,
    sort_by: params?.sort_by,
    sort_dir: params?.sort_dir,
    breed_ids: csv(params?.breed_ids),
    lot_ids: csv(params?.lot_ids),
    sex: csv(params?.sex),
    labels: csv(params?.labels),
    in_milk_withdrawal: params?.in_milk_withdrawal,
    repro_status: csv(params?.repro_status),
  };
}

export async function listAnimals(params?: ListAnimalsParams) {
  return apiFetch<AnimalsListResponse>("/api/v1/animals/", {
    withAuth: true,
    withTenant: true,
    query: animalsQuery(params),
  });
}

/** Every animal matching the filters (no paging) as an Excel file. */
export function exportAnimalsXlsx(params: Omit<ListAnimalsParams, "cursor" | "limit" | "offset" | "page">) {
  return downloadXlsx("/api/v1/animals/", {
    query: { ...animalsQuery(params), format: "xlsx" },
    fallbackName: "animales.xlsx",
  });
}

/**
 * Every animal matching the filters, paging at the API maximum (500): the
 * pickers and lookups that need the whole herd no longer lose animals past
 * the first page. Same shape as listAnimals.
 */
export async function listAllAnimals(
  params?: Omit<ListAnimalsParams, "cursor" | "limit" | "offset" | "page">
): Promise<AnimalsListResponse> {
  const limit = 500;
  const first = await listAnimals({ ...params, page: 1, limit });
  const items: AnimalResponse[] = [...(first.items ?? [])];
  const total = first.total ?? items.length;
  for (let page = 2; items.length < total; page++) {
    const got = (await listAnimals({ ...params, page, limit })).items ?? [];
    if (!got.length) break;
    items.push(...got);
  }
  return { ...first, items, total };
}

export async function fetchAllLactatingAnimals(): Promise<
  Array<{ id: string; name: string; tag: string }>
> {
  const pageSize = 100;
  const first = await listAnimals({
    status_codes: "LACTATING",
    page: 1,
    limit: pageSize,
  });
  const items = [...(first.items ?? [])];
  const total = first.total ?? items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  for (let p = 2; p <= totalPages; p++) {
    const res = await listAnimals({
      status_codes: "LACTATING",
      page: p,
      limit: pageSize,
    });
    items.push(...(res.items ?? []));
  }

  return items.map((a) => ({
    id: a.id,
    name: a.name ?? a.tag ?? "",
    tag: a.tag ?? "",
  }));
}

/** Every status of a living animal of the farm. */
export const LIVE_STATUS_CODES = "LACTATING,DRY,PREGNANT_DRY,CALF,HEIFER,PREGNANT_HEIFER,BULL";

/** All animals still in the herd (pages of 500), sorted by tag. */
export async function fetchAllLiveAnimals(): Promise<AnimalResponse[]> {
  const limit = 500;
  const out: AnimalResponse[] = [];
  for (let page = 1; ; page++) {
    const res = await listAnimals({ status_codes: LIVE_STATUS_CODES, page, limit, sort_by: "tag", sort_dir: "asc" });
    out.push(...(res.items ?? []));
    if ((res.items ?? []).length < limit || out.length >= (res.total ?? 0)) break;
  }
  return out;
}

export async function getAnimal(id: string) {
  return apiFetch<AnimalResponse>(`/api/v1/animals/${id}`, {
    withAuth: true,
    withTenant: true,
  });
}

/** Reproductive status, days in milk, key dates and alerts of one animal. */
export async function getAnimalSummary(id: string, date?: string) {
  return apiFetch<AnimalSummary>(`/api/v1/animals/${id}/summary`, {
    withAuth: true,
    withTenant: true,
    query: { date },
  });
}

export async function createAnimal(payload: {
  tag: string;
  name?: string | null;
  breed?: string | null;
  breed_variant?: string | null;
  breed_id?: string | null;
  birth_date?: string | null; // YYYY-MM-DD
  lot?: string | null;
  lot_id?: string | null;
  status_id?: string | null;
  photo_url?: string | null;
  labels?: string[];
}) {
  return apiFetch<AnimalResponse>("/api/v1/animals/", {
    method: "POST",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}

export async function updateAnimal(
  id: string,
  payload: Partial<
    Omit<AnimalResponse, "id" | "tenant_id" | "created_at" | "updated_at">
  > & { version: number }
) {
  return apiFetch<AnimalResponse>(`/api/v1/animals/${id}`, {
    method: "PUT",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}

export async function deleteAnimal(id: string) {
  return apiFetch<void>(`/api/v1/animals/${id}`, {
    method: "DELETE",
    withAuth: true,
    withTenant: true,
  });
}

export async function getAnimalStatuses(lang: string = "es") {
  return apiFetch<AnimalStatusResponse[]>("/api/v1/animals/statuses/list", {
    withAuth: true,
    withTenant: true,
    query: {
      lang,
    },
  });
}

export async function getNextTag() {
  return apiFetch<{ next_tag: string }>("/api/v1/animals/next-tag", {
    withAuth: true,
    withTenant: true,
  });
}

export async function getLabelSuggestions(query: string = "") {
  return apiFetch<string[]>("/api/v1/animals/labels/suggestions", {
    withAuth: true,
    withTenant: true,
    query: { q: query },
  });
}

// Photo upload functions
export async function getPhotoUploadUrl(animalId: string, contentType: string) {
  return apiFetch<AnimalPhotoUploadResponse>(
    `/api/v1/animals/${animalId}/photos/uploads`,
    {
      method: "POST",
      withAuth: true,
      withTenant: true,
      body: { content_type: contentType },
    }
  );
}

export async function uploadPhotoToS3(
  uploadUrl: string,
  fields: Record<string, string>,
  file: File
) {
  const formData = new FormData();
  Object.entries(fields).forEach(([key, value]) => {
    formData.append(key, value);
  });
  formData.append("file", file);

  const response = await fetch(uploadUrl, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`S3 upload failed: ${response.status}`);
  }
}

export async function confirmPhotoUpload(
  animalId: string,
  payload: {
    storage_key: string;
    mime_type: string;
    size_bytes: number;
    title?: string;
    description?: string;
    is_primary: boolean;
    position: number;
  }
) {
  return apiFetch<AnimalPhotoResponse>(`/api/v1/animals/${animalId}/photos`, {
    method: "POST",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}

export async function listAnimalPhotos(animalId: string) {
  return apiFetch<AnimalPhotoResponse[]>(`/api/v1/animals/${animalId}/photos`, {
    withAuth: true,
    withTenant: true,
  });
}

export async function deleteAnimalPhoto(animalId: string, photoId: string) {
  return apiFetch<void>(`/api/v1/animals/${animalId}/photos/${photoId}`, {
    method: "DELETE",
    withAuth: true,
    withTenant: true,
  });
}

export async function updateAnimalPhoto(
  animalId: string,
  photoId: string,
  payload: {
    is_primary?: boolean;
    position?: number;
    title?: string;
    description?: string;
  }
) {
  // Backend expects all fields from CreatePhotoRequest
  // We need to fetch the photo first to get the required fields
  const photos = await listAnimalPhotos(animalId);
  const photo = photos.find((p) => p.id === photoId);

  if (!photo) {
    throw new Error("Photo not found");
  }

  return apiFetch<AnimalPhotoResponse>(
    `/api/v1/animals/${animalId}/photos/${photoId}`,
    {
      method: "PUT",
      withAuth: true,
      withTenant: true,
      body: {
        storage_key: photo.storage_key || "",
        mime_type: photo.mime_type || "image/jpeg",
        size_bytes: photo.size_bytes || 0,
        title: payload.title ?? photo.title,
        description: payload.description ?? photo.description,
        is_primary: payload.is_primary ?? photo.is_primary,
        position: payload.position ?? photo.position,
      },
    }
  );
}

export async function uploadAnimalPhoto(
  animalId: string,
  file: File,
  options?: {
    position?: number;
    is_primary?: boolean;
    title?: string;
    description?: string;
  }
) {
  // Step 1: Get presigned URL
  const { upload_url, storage_key, fields } = await getPhotoUploadUrl(
    animalId,
    file.type
  );

  // Step 2: Upload to S3
  await uploadPhotoToS3(upload_url, fields, file);

  // Step 3: Confirm in backend
  return confirmPhotoUpload(animalId, {
    storage_key,
    mime_type: file.type,
    size_bytes: file.size,
    title: options?.title,
    description: options?.description,
    is_primary: options?.is_primary ?? false,
    position: options?.position ?? 0,
  });
}

export async function uploadMultiplePhotos(animalId: string, files: File[]) {
  const results: AnimalPhotoResponse[] = [];

  // Get existing photos to determine starting position
  let existingPhotos: AnimalPhotoResponse[];
  try {
    existingPhotos = await listAnimalPhotos(animalId);
  } catch (error) {
    // If animal has no photos yet, start from 0
    existingPhotos = [];
  }

  // Find the highest position or start from 0
  const maxPosition =
    existingPhotos.length > 0
      ? Math.max(...existingPhotos.map((p) => p.position))
      : -1;

  // Check if there's already a primary photo
  const hasPrimary = existingPhotos.some((p) => p.is_primary);

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const result = await uploadAnimalPhoto(animalId, file, {
      position: maxPosition + 1 + i,
      is_primary: !hasPrimary && i === 0, // Only set first as primary if no primary exists
      title: `Foto ${existingPhotos.length + i + 1}`,
    });
    results.push(result);
  }

  return results;
}
