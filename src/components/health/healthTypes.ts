import type { HealthEventType } from "@/services/healthRecords";

export const HEALTH_TYPES: HealthEventType[] = ["VACCINATION", "TREATMENT", "VET_OBSERVATION", "EMERGENCY"];

export const HEALTH_TYPE_KEYS: Record<HealthEventType, string> = {
  VACCINATION: "health.vaccination",
  TREATMENT: "health.treatment",
  VET_OBSERVATION: "health.vetObservation",
  EMERGENCY: "health.emergency",
};

export const HEALTH_TYPE_BADGE: Record<HealthEventType, string> = {
  VACCINATION: "bg-info/10 text-info border-info/20",
  TREATMENT: "bg-warning/15 text-warning border-warning/25",
  VET_OBSERVATION: "bg-muted text-foreground border-border",
  EMERGENCY: "bg-destructive/10 text-destructive border-destructive/20",
};
