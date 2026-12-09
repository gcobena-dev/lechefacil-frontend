import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/**
 * Sistema de diseño — estructura de página.
 *
 *   <Page>                      ancho y separación estándar (el relleno lo pone AppLayout)
 *     <PageHeader title=… description=… back actions={<Button…/>} />
 *     …secciones (Card, Tabs, listas)
 *   </Page>
 *
 * Anchos: `wide` listas y tableros (1280 px) · `default` 1024 px · `narrow` formularios (768 px).
 * No agregar `px-4`, `container` ni `max-w-*` a mano en las páginas.
 */
const pageVariants = cva("mx-auto w-full min-w-0 space-y-4 sm:space-y-6", {
  variants: {
    width: {
      wide: "max-w-7xl",
      default: "max-w-5xl",
      narrow: "max-w-3xl",
    },
  },
  defaultVariants: { width: "wide" },
});

export interface PageProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof pageVariants> {}

export function Page({ className, width, ...props }: PageProps) {
  return <div className={cn(pageVariants({ width }), className)} {...props} />;
}

export interface PageHeaderProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Botón de volver: una ruta, o `true` para volver a la pantalla anterior */
  back?: string | boolean;
  backLabel?: string;
  /** Botones a la derecha (en el celular bajan debajo del título) */
  actions?: React.ReactNode;
  /** Contenido junto al título (p. ej. un Badge de estado) */
  meta?: React.ReactNode;
}

/** Encabezado único de página: mismo tamaño de título, volver y acciones en toda la app. */
export function PageHeader({ title, description, back, backLabel = "Volver", actions, meta, className, ...props }: PageHeaderProps) {
  const navigate = useNavigate();
  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between", className)} {...props}>
      <div className="flex min-w-0 items-start gap-2 sm:min-w-[16rem] sm:flex-1">
        {back &&
          (typeof back === "string" ? (
            <Button asChild variant="ghost" size="icon" className="-ml-2 shrink-0" aria-label={backLabel}>
              <Link to={back}>
                <ArrowLeft />
              </Link>
            </Button>
          ) : (
            <Button variant="ghost" size="icon" className="-ml-2 shrink-0" aria-label={backLabel} onClick={() => navigate(-1)}>
              <ArrowLeft />
            </Button>
          ))}
        <div className={cn("min-w-0", back && "pt-1.5 sm:pt-1")}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{title}</h1>
            {meta}
          </div>
          {description && <p className="mt-1 text-sm text-muted-foreground sm:text-base">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2 [&>*:not([data-size^=icon])]:flex-1 sm:[&>*]:flex-none">{actions}</div>}
    </div>
  );
}

/** Título de sección dentro de una página (fuera de una Card). */
export function SectionHeader({
  title,
  description,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-2", className)}>
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/**
 * Barra de filtros de una lista: búsqueda y Selects en tamaño `sm`.
 * En el celular cada control ocupa el ancho completo; desde `sm` van en línea.
 */
export function FilterBar({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center [&>*]:w-full sm:[&>*]:w-auto sm:[&>*:first-child]:min-w-56 sm:[&>*:first-child]:flex-1",
        className,
      )}
      {...props}
    />
  );
}
