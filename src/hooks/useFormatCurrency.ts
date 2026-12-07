import { useCallback } from "react";
import { useTenantSettings } from "@/hooks/useTenantSettings";
import { formatCurrency } from "@/utils/format";

/** `formatCurrency` bound to the currency configured for the current farm. */
export function useFormatCurrency() {
  const { data: settings } = useTenantSettings();
  const currency = settings?.default_currency || "USD";
  return useCallback(
    (amount: number | string | null | undefined) => formatCurrency(amount, currency),
    [currency]
  );
}

export default useFormatCurrency;
