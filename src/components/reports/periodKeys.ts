import { APP_LOCALE } from "@/utils/format";

/**
 * The production report keys its periods as the backend groups them:
 * "27/10" (daily, no year), "Semana 44" (weekly) or "10/2026" (monthly).
 * These turn a key into something to sort by and to show.
 */

function ymd(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "27/10" → the date in [from, to] with that day and month (handles ranges across new year). */
export function dayKeyToDate(key: string, from: string, to: string): Date {
  const [d, m] = key.split("/").map(Number);
  const start = ymd(from);
  const end = ymd(to);
  for (let y = start.getFullYear(); y <= end.getFullYear(); y++) {
    const candidate = new Date(y, m - 1, d);
    if (candidate >= start && candidate <= end) return candidate;
  }
  return new Date(end.getFullYear(), m - 1, d);
}

/** A number that orders the keys of one report chronologically. */
export function periodSortValue(key: string, period: string, from: string, to: string): number {
  if (period === "monthly") {
    const [m, y] = key.split("/").map(Number);
    return y * 100 + m;
  }
  if (period === "weekly") {
    const week = Number(key.replace(/\D/g, "")) || 0;
    // Weeks after new year in a range that crosses it come last
    const crosses = ymd(from).getFullYear() !== ymd(to).getFullYear();
    return crosses && week < 27 ? week + 100 : week;
  }
  return dayKeyToDate(key, from, to).getTime();
}

/** How a period is shown: "dom 8 nov", "Semana 45", "nov 2026". */
export function periodLabel(key: string, period: string, from: string, to: string): string {
  if (period === "monthly") {
    const [m, y] = key.split("/").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(APP_LOCALE, { month: "short", year: "numeric" });
  }
  if (period === "weekly") return key;
  return dayKeyToDate(key, from, to).toLocaleDateString(APP_LOCALE, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
