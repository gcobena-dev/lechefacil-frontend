import type { ReproStatus, UdderClassification } from "@/services/types";
import { categoryTone, statusTone } from "@/utils/status-colors";

/** Lifecycle order, used by filters and legends. */
export const REPRO_STATUSES: ReproStatus[] = [
  "FRESCA",
  "VACIA",
  "SERVIDA",
  "PRENADA",
  "SECA",
  "NOVILLA",
  "DESCARTE",
];

/** Chip color: open cows call for attention, pregnant ones are fine. */
export const REPRO_TONE: Record<ReproStatus, string> = {
  FRESCA: categoryTone[2],
  VACIA: statusTone.warning,
  SERVIDA: statusTone.info,
  PRENADA: statusTone.success,
  SECA: statusTone.neutral,
  NOVILLA: categoryTone[4],
  DESCARTE: statusTone.destructive,
};

export const UDDER_CLASSES: UdderClassification[] = ["CRONICA", "INFECTADA", "CURADA", "SANA"];

export const UDDER_TONE: Record<UdderClassification, string> = {
  SANA: statusTone.success,
  CURADA: statusTone.info,
  INFECTADA: statusTone.warning,
  CRONICA: statusTone.destructive,
};
