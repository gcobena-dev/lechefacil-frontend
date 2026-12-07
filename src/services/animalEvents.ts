import { apiFetch } from "./client";
import { getEventTypeTone } from "@/utils/status-colors";

export type EventType =
  | "CALVING"
  | "DRY_OFF"
  | "SALE"
  | "DEATH"
  | "CULL"
  | "SERVICE"
  | "EMBRYO_TRANSFER"
  | "BIRTH"
  | "ABORTION"
  | "TRANSFER";

export interface AnimalEvent {
  id: string;
  tenant_id: string;
  animal_id: string;
  type: EventType;
  occurred_at: string;
  data?: Record<string, any>;
  parent_event_id?: string;
  new_status_id?: string;
  created_at: string;
  updated_at: string;
  version: number;
  /** Set when the event was annulled; it stays on the timeline, struck through. */
  voided_at?: string | null;
  void_reason?: string | null;
  voided_by?: string | null;
  recorded_by?: string | null;
}

/** What the backend undid when voiding an event. */
export type VoidRevertedCode =
  | "lactation_removed"
  | "lactation_reopened"
  | "services_restored"
  | "calf_removed"
  | "calf_kept"
  | "lot_restored"
  | "status_restored"
  | "reactivated"
  | "service_removed"
  | "straws_returned";

export interface VoidEventResult {
  event: AnimalEvent;
  reverted: string[];
  new_status_id?: string | null;
  new_status_code?: string | null;
  calf_removed?: string | null;
  calf_kept?: string | null;
}

export interface EventEffects {
  event: AnimalEvent;
  lactation_opened?: string;
  lactation_closed?: string;
  new_status_id?: string;
  new_status_code?: string;
  calf_created?: string;
  parentage_created?: string[];
  disposition_set?: boolean;
  message?: string;
}

export interface AnimalEventListResponse {
  items: AnimalEvent[];
  total: number;
  page: number;
  per_page: number;
}

export interface RegisterEventPayload {
  type: EventType;
  occurred_at: string;
  data?: Record<string, any>;
}

export interface BirthEventData {
  calf_tag: string;
  calf_sex: "MALE" | "FEMALE";
  calf_name?: string;
  birth_weight?: number;
  assisted?: boolean;
  notes?: string;
}

export interface ServiceEventData {
  /** Local sire: an animal of the herd */
  sire_id?: string;
  /** Bull from the sire catalog, resolved by the API for the timeline link */
  sire_catalog_id?: string;
  sire_name?: string;
  sire_code?: string;
  external_sire_code?: string;
  external_sire_registry?: string;
  method?: "AI" | "NATURAL" | "ET";
  technician?: string;
  notes?: string;
}

export interface DispositionEventData {
  reason: string;
  buyer?: string;
  price?: number;
  cause?: string;
  notes?: string;
}

/**
 * Register a new event for an animal
 */
export const registerAnimalEvent = async (
  animalId: string,
  payload: RegisterEventPayload
): Promise<EventEffects> => {
  return apiFetch<EventEffects>(`/api/v1/animals/${animalId}/events`, {
    method: "POST",
    body: payload,
    withAuth: true,
    withTenant: true,
  });
};

/**
 * Void (annul) the animal's last non-voided event and undo its effects.
 * 422 when it is not the last one (details.last_event_id) or already voided.
 */
export const voidAnimalEvent = async (
  animalId: string,
  eventId: string,
  reason: string
): Promise<VoidEventResult> => {
  return apiFetch<VoidEventResult>(
    `/api/v1/animals/${animalId}/events/${eventId}/void`,
    {
      method: "POST",
      body: { reason },
      withAuth: true,
      withTenant: true,
    }
  );
};

/**
 * Get the timeline of events for an animal
 */
export const getAnimalEvents = async (
  animalId: string,
  page: number = 1,
  perPage: number = 10
): Promise<AnimalEventListResponse> => {
  const params = new URLSearchParams({
    page: String(page),
    per_page: String(perPage),
  });
  return apiFetch<AnimalEventListResponse>(
    `/api/v1/animals/${animalId}/events?${params.toString()}`,
    {
      method: "GET",
      withAuth: true,
      withTenant: true,
    }
  );
};

/**
 * Helper to get event type label
 */
export const getEventTypeLabel = (type: EventType): string => {
  // Return i18n key to translate in UI components
  const labels: Record<EventType, string> = {
    CALVING: "animals.event.calving",
    DRY_OFF: "animals.event.dryOff",
    SALE: "animals.event.sale",
    DEATH: "animals.event.death",
    CULL: "animals.event.cull",
    SERVICE: "animals.event.service",
    EMBRYO_TRANSFER: "animals.event.embryoTransfer",
    BIRTH: "animals.event.birth",
    ABORTION: "animals.event.abortion",
    TRANSFER: "animals.event.transfer",
  };
  return labels[type] || type;
};

/**
 * Helper to get event type color
 */
export const getEventTypeColor = (type: EventType): string => getEventTypeTone(type);
