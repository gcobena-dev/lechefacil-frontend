import type { ReactNode } from "react";
import { toast as sonner } from "sonner";

/**
 * Sistema de diseño — avisos. La app tiene un solo sistema de avisos (Sonner, ver ui/sonner.tsx).
 * Este hook conserva la API antigua `toast({ title, description, variant })` y la traduce a Sonner,
 * para que todos los avisos se vean igual. En código nuevo se puede usar `toast.success/error` de "sonner".
 */
export interface ToastOptions {
  title?: ReactNode;
  description?: ReactNode;
  variant?: "default" | "destructive" | "success";
  duration?: number;
}

function toast({ title, description, variant = "default", duration = 4000 }: ToastOptions) {
  const message = title ?? description ?? "";
  const opts = { description: title ? description : undefined, duration };
  const id =
    variant === "destructive"
      ? sonner.error(message, opts)
      : variant === "success"
        ? sonner.success(message, opts)
        : sonner(message, opts);
  return { id, dismiss: () => sonner.dismiss(id) };
}

function useToast() {
  return { toast, dismiss: (id?: string | number) => sonner.dismiss(id) };
}

export { useToast, toast };
