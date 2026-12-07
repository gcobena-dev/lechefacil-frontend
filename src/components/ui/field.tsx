import * as React from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: React.ReactNode;
  /** id del control, para que el label lo enfoque */
  htmlFor?: string;
  /** Ayuda bajo el control */
  hint?: React.ReactNode;
  /** Mensaje de error (reemplaza la ayuda y pinta el texto en rojo) */
  error?: React.ReactNode;
  required?: boolean;
}

/**
 * Sistema de diseño — campo de formulario: etiqueta, control, ayuda y error con la misma
 * separación en todos los formularios (para react-hook-form usar ui/form, que se ve igual).
 */
export function Field({ label, htmlFor, hint, error, required, className, children, ...props }: FieldProps) {
  return (
    <div className={cn("grid min-w-0 content-start gap-1.5", className)} {...props}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-destructive" aria-hidden>*</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p className="text-sm font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

/** Botones al pie de un formulario: a la derecha, el principal al final; apilados a todo el ancho en el celular. */
export function FormActions({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto", className)}
      {...props}
    />
  );
}

/** Rejilla de formulario: una columna en el celular, `cols` desde `sm`. */
export function FieldGrid({ cols = 2, className, ...props }: React.HTMLAttributes<HTMLDivElement> & { cols?: 1 | 2 | 3 }) {
  return (
    <div
      className={cn(
        "grid gap-4",
        cols === 2 && "sm:grid-cols-2",
        cols === 3 && "sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
      {...props}
    />
  );
}
