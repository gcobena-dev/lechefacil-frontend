import type { TodaySeverity } from "@/services/dashboard";

/** Rows shown before "Ver todos": urgent sections show more, informative ones stay short. */
export function visibleRows(severity: TodaySeverity): number {
  return severity === "info" ? 3 : 5;
}
