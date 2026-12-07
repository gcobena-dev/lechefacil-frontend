/**
 * One place for how dates, money and numbers look in the app.
 *
 * The UI is Spanish (Ecuador), so formatting uses a fixed locale instead of
 * `navigator.language`: a phone set to English must not turn "6 dic 2026" into
 * "Dec 6, 2026" in the middle of a Spanish screen.
 */
export const APP_LOCALE = "es-EC";

/** Read a date-only string ("2026-12-06") as local midnight, anything else as-is. */
function parseDateValue(value: string | Date): Date {
  if (value instanceof Date) return value;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(value);
}

function format(
  value: string | Date | null | undefined,
  options: Intl.DateTimeFormatOptions
): string {
  if (!value) return "-";
  const d = parseDateValue(value);
  if (isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat(APP_LOCALE, options).format(d);
}

/** Date and time: "6 dic 2026, 07:30". */
export function formatDate(value?: string | Date | null): string {
  return format(value, { dateStyle: "medium", timeStyle: "short" });
}

/** Date without time: "6/12/2026". */
export function formatDateOnly(value?: string | Date | null): string {
  return format(value, { day: "numeric", month: "numeric", year: "numeric" });
}

/** Readable date without time: "6 dic 2026". */
export function formatDateMedium(value?: string | Date | null): string {
  return format(value, { day: "numeric", month: "short", year: "numeric" });
}

/** Long date: "6 de diciembre de 2026". */
export function formatDateLong(value?: string | Date | null): string {
  return format(value, { day: "numeric", month: "long", year: "numeric" });
}

/** Time only, 24 h: "07:30". */
export function formatTime(value?: string | Date | null): string {
  return format(value, { hour: "2-digit", minute: "2-digit", hour12: false });
}

/** Money in the farm's currency (USD when the farm has none configured). */
export function formatCurrency(
  amount: number | string | null | undefined,
  currency = "USD",
  /** Fixed decimals, e.g. 3 for amounts per litre (default: the currency's). */
  fractionDigits?: number
): string {
  const n = typeof amount === "string" ? Number(amount) : amount ?? 0;
  const digits =
    fractionDigits === undefined
      ? {}
      : { minimumFractionDigits: fractionDigits, maximumFractionDigits: fractionDigits };
  try {
    return new Intl.NumberFormat(APP_LOCALE, { style: "currency", currency, ...digits }).format(
      Number.isFinite(n) ? n : 0
    );
  } catch {
    // Unknown currency code: show the number with the code next to it.
    return `${(Number.isFinite(n) ? n : 0).toFixed(fractionDigits ?? 2)} ${currency}`;
  }
}

/** Plain number with thousands separators: "1.234,5". */
export function formatNumber(value: number | null | undefined, maxFractionDigits = 1): string {
  return new Intl.NumberFormat(APP_LOCALE, { maximumFractionDigits: maxFractionDigits }).format(
    Number.isFinite(value as number) ? (value as number) : 0
  );
}

/**
 * Parse what someone typed in a numeric field. Accepts a comma as the decimal
 * separator ("12,5"), which is what a Spanish keyboard produces. Returns NaN
 * for empty or invalid input.
 */
export function parseDecimal(value: string | number | null | undefined): number {
  if (typeof value === "number") return value;
  if (value == null) return NaN;
  const s = value.trim().replace(/\s/g, "");
  if (!s) return NaN;
  // "1.234,5" → "1234.5"; "12,5" → "12.5"; "12.5" stays.
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(normalized)) return NaN;
  return Number(normalized);
}

/** Keep only characters that can form a decimal number while typing. */
export function sanitizeDecimalInput(value: string): string {
  return value.replace(/[^\d.,]/g, "");
}

/** Keep what a decimal field may hold, with a typed comma stored as a dot. */
export function normalizeDecimalInput(value: string): string {
  return sanitizeDecimalInput(value).replace(",", ".");
}

/** Like normalizeDecimalInput but keeps a leading minus (bonus or penalty). */
export function normalizeSignedDecimalInput(value: string): string {
  const negative = /^\s*[-−]/.test(value);
  return (negative ? "-" : "") + normalizeDecimalInput(value);
}
