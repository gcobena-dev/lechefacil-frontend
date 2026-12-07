import type { HealthEventType } from "@/services/healthRecords";

export const HEALTH_TYPES: HealthEventType[] = ["VACCINATION", "TREATMENT", "VET_OBSERVATION", "EMERGENCY"];

export const HEALTH_TYPE_KEYS: Record<HealthEventType, string> = {
  VACCINATION: "health.vaccination",
  TREATMENT: "health.treatment",
  VET_OBSERVATION: "health.vetObservation",
  EMERGENCY: "health.emergency",
};

/** Badge variant per event type (see Badge in ui/badge). */
export const HEALTH_TYPE_BADGE: Record<HealthEventType, "info" | "warning" | "muted" | "destructive"> = {
  VACCINATION: "info",
  TREATMENT: "warning",
  VET_OBSERVATION: "muted",
  EMERGENCY: "destructive",
};
