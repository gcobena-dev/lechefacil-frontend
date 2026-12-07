/**
 * Human-readable message for a failed API call.
 *
 * The backend answers `{code, message, details}` for its own errors and
 * FastAPI's `{detail: [...]}` for request validation; a toast that only says
 * "Error" leaves the user guessing, so show whatever the server explained.
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  const e = error as {
    message?: string;
    isNetworkError?: boolean;
    details?: { message?: unknown; detail?: unknown };
  } | null;
  if (!e) return fallback;
  if (e.isNetworkError && e.message) return e.message;

  const details = e.details;
  if (details) {
    if (typeof details.message === "string" && details.message) return details.message;
    const detail = details.detail;
    if (typeof detail === "string" && detail) return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((d: { msg?: string; loc?: unknown[] }) => {
          const field = Array.isArray(d?.loc) ? d.loc[d.loc.length - 1] : undefined;
          return field && d?.msg ? `${String(field)}: ${d.msg}` : d?.msg;
        })
        .filter(Boolean)
        .join(" · ") || fallback;
    }
  }
  return fallback;
}
