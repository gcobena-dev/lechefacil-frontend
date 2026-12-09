import { apiFetch } from "./client";

// --- Types ---

export type DeviceRecordStatus = "pending" | "imported" | "rejected";

export interface DeviceRecord {
  id: string;
  device_record_id: number;
  codigo: string;
  /** Kilograms, as the scale weighs; the API sends a decimal (string or number). */
  peso: string | number;
  /** As typed on the scale: DD/MM/YYYY and HH:MM. */
  fecha: string;
  hora: string;
  turno: string;
  status: DeviceRecordStatus | string;
  matched_animal_id: string | null;
  batch_id: string | null;
  created_at: string;
  /** Real day of the weighing (parsed by the backend from `fecha`). */
  record_date?: string | null;
  /** AM | PM, the shift the import uses. */
  shift?: string | null;
  /** Why the import rejected it. */
  status_reason?: string | null;
  milk_production_id?: string | null;
}

export interface ScaleDevice {
  id: string;
  tenant_id: string;
  name: string;
  api_key_masked: string;
  api_key?: string;
  pairing_pin?: string;
  pairing_pin_expires_at?: string;
  is_active: boolean;
  last_seen_at: string | null;
  firmware_version: string | null;
  wifi_ssid: string | null;
  created_at: string;
}

export interface PairingPinResponse {
  pin: string;
  expires_at: string;
}

export interface PendingRecordsResponse {
  items: DeviceRecord[];
  total: number;
}

// --- Scale Devices API ---

const authOpts = { withAuth: true, withTenant: true } as const;

export async function listScaleDevices(): Promise<ScaleDevice[]> {
  const res = await apiFetch<ScaleDevice[] | { items: ScaleDevice[] }>(
    "/api/v1/scale-devices/",
    authOpts
  );
  return Array.isArray(res) ? res : res.items;
}

export async function createScaleDevice(payload: {
  name: string;
  wifi_ssid?: string;
  wifi_password?: string;
}): Promise<ScaleDevice> {
  return apiFetch("/api/v1/scale-devices/", {
    ...authOpts,
    method: "POST",
    body: payload,
  });
}

export async function getScaleDevice(deviceId: string): Promise<ScaleDevice> {
  return apiFetch(`/api/v1/scale-devices/${deviceId}`, authOpts);
}

export async function updateScaleDevice(
  deviceId: string,
  payload: {
    name?: string;
    wifi_ssid?: string;
    wifi_password?: string;
    is_active?: boolean;
  }
): Promise<ScaleDevice> {
  return apiFetch(`/api/v1/scale-devices/${deviceId}`, {
    ...authOpts,
    method: "PUT",
    body: payload,
  });
}

export async function regenerateDeviceKey(
  deviceId: string
): Promise<ScaleDevice> {
  return apiFetch(`/api/v1/scale-devices/${deviceId}/regenerate-key`, {
    ...authOpts,
    method: "POST",
  });
}

export async function generatePairingPin(
  deviceId: string
): Promise<PairingPinResponse> {
  return apiFetch(`/api/v1/scale-devices/${deviceId}/generate-pin`, {
    ...authOpts,
    method: "POST",
  });
}

// --- Pending Records API ---

export async function getPendingRecords(
  deviceId: string,
  params?: { status?: string; limit?: number; offset?: number; fecha?: string; date_from?: string }
): Promise<PendingRecordsResponse> {
  const query = new URLSearchParams();
  if (params?.status) query.set("status", params.status);
  if (params?.limit) query.set("limit", String(params.limit));
  if (params?.offset) query.set("offset", String(params.offset));
  if (params?.fecha) query.set("fecha", params.fecha);
  if (params?.date_from) query.set("date_from", params.date_from);
  const qs = query.toString();
  return apiFetch(
    `/api/v1/scale-devices/${deviceId}/records${qs ? `?${qs}` : ""}`,
    authOpts
  );
}

export interface ScaleImportMapping {
  record_id: string;
  animal_id: string;
}

export interface ScaleImportItem {
  record_id: string;
  device_record_id: number;
  codigo: string;
  status: "imported" | "rejected" | "skipped";
  reason: string | null;
  animal_id: string | null;
  milk_production_id: string | null;
  date: string | null;
  shift: string | null;
}

export interface ScaleImportResponse {
  imported: number;
  rejected: number;
  skipped: number;
  productions_created: number;
  productions_updated: number;
  items: ScaleImportItem[];
}

/**
 * Let the backend turn weighings into milk productions: it matches the code
 * with the ear tag (or uses `mappings`), groups by animal/day/shift and is
 * idempotent. With `record_ids` only those are imported (plus the mapped ones,
 * even if they were rejected before).
 */
export async function importDeviceRecords(
  deviceId: string,
  payload: {
    record_ids?: string[];
    mappings?: ScaleImportMapping[];
    date_from?: string;
    date_to?: string;
  }
): Promise<ScaleImportResponse> {
  return apiFetch(`/api/v1/scale-devices/${deviceId}/records/import`, {
    ...authOpts,
    method: "POST",
    body: payload,
    timeoutMs: 60_000,
  });
}

/** Every record of one status of a device (the API pages at 500). */
export async function fetchDeviceRecords(
  deviceId: string,
  status: DeviceRecordStatus,
  fecha?: string,
  dateFrom?: string
): Promise<DeviceRecord[]> {
  const limit = 500;
  const out: DeviceRecord[] = [];
  for (let offset = 0; ; offset += limit) {
    const res = await getPendingRecords(deviceId, { status, limit, offset, fecha, date_from: dateFrom });
    out.push(...res.items);
    if (res.items.length < limit || out.length >= res.total) break;
  }
  return out;
}
