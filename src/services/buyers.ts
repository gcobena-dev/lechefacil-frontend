import { apiFetch } from "./client";
import type { BuyerResponse, QualityRules } from "./types";

/**
 * Buyers of the farm. By default only the active ones, which is what every
 * picker (prices, default buyer, deliveries) should offer; pass
 * `includeInactive` to resolve names of old records or to manage them.
 * The flag is always sent: the API answers every buyer when it is missing
 * (older APKs rely on that), so "only active" has to be asked for.
 */
export async function listBuyers(includeInactive = false) {
  return apiFetch<BuyerResponse[]>("/api/v1/buyers/", {
    withAuth: true,
    withTenant: true,
    query: { include_inactive: includeInactive },
  });
}

export async function updateBuyer(
  id: string,
  payload: {
    name?: string;
    code?: string | null;
    contact?: string | null;
    is_active?: boolean;
    /** null removes the rules. */
    quality_rules?: QualityRules | null;
  }
) {
  return apiFetch<BuyerResponse>(`/api/v1/buyers/${id}`, {
    method: "PUT",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}

export async function createBuyer(payload: {
  name: string;
  code?: string | null;
  contact?: string | null;
  is_active?: boolean;
}) {
  return apiFetch<BuyerResponse>("/api/v1/buyers/", {
    method: "POST",
    withAuth: true,
    withTenant: true,
    body: payload,
  });
}
