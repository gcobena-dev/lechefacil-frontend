import { apiFetch } from "./client";
import { BuyerResponse } from "./types";

/**
 * Buyers of the farm. By default only the active ones, which is what every
 * picker (prices, default buyer, deliveries) should offer; pass
 * `includeInactive` to resolve names of old records or to manage them.
 */
export async function listBuyers(includeInactive = false) {
  return apiFetch<BuyerResponse[]>("/api/v1/buyers/", {
    withAuth: true,
    withTenant: true,
    query: includeInactive ? { include_inactive: true } : undefined,
  });
}

export async function updateBuyer(
  id: string,
  payload: {
    name?: string;
    code?: string | null;
    contact?: string | null;
    is_active?: boolean;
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
