import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  icon?: LucideIcon;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Acción principal (p. ej. un Button para crear el primero) */
  action?: React.ReactNode;
  /** `sm` dentro de una Card o pestaña; `default` como contenido de página */
  size?: "sm" | "default";
}

/** Sistema de diseño — estado vacío: icono, mensaje y acción, igual en todas las listas. */
export function EmptyState({ icon: Icon, title, description, action, size = "default", className, ...props }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        size === "sm" ? "gap-2 px-4 py-8" : "gap-3 px-6 py-12 sm:py-16",
        className,
      )}
      {...props}
    >
      {Icon && (
        <div className={cn("flex items-center justify-center rounded-full bg-muted text-muted-foreground", size === "sm" ? "h-10 w-10" : "h-12 w-12")}>
          <Icon className={size === "sm" ? "h-5 w-5" : "h-6 w-6"} />
        </div>
      )}
      <div className="max-w-sm space-y-1">
        <p className={cn("font-semibold text-foreground", size === "sm" ? "text-sm" : "text-base")}>{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
