import { cva, type VariantProps } from "class-variance-authority";

/**
 * Sistema de diseño — controles de formulario.
 *
 * Una sola definición para todo lo que se escribe o se elige: Input, SelectTrigger,
 * Textarea, Autocomplete, DateInput y TagInput. Así un desplegable se ve igual que
 * un campo de texto en cualquier pantalla (mismo alto, borde, radio, foco y error).
 *
 * Alturas: `default` 44 px (objetivo táctil en campo), `sm` 36 px (filtros y barras
 * de herramientas, iguala a Button size="sm"). No fijar alturas con className.
 */
export const controlVariants = cva(
  [
    "flex w-full items-center rounded-control border border-input bg-card text-foreground shadow-xs",
    "ring-offset-background transition-[border-color,box-shadow] placeholder:text-muted-foreground",
    "hover:border-foreground/25",
    "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "disabled:cursor-not-allowed disabled:opacity-50",
    "aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive",
  ].join(" "),
  {
    variants: {
      size: {
        default: "h-11 px-3 text-base md:text-sm",
        sm: "h-9 px-2.5 text-sm",
        /** Sin alto fijo (Textarea, TagInput) */
        auto: "min-h-11 px-3 py-2 text-base md:text-sm",
      },
    },
    defaultVariants: { size: "default" },
  },
);

export type ControlSize = NonNullable<VariantProps<typeof controlVariants>["size"]>;

/** Superficie flotante común: listas de Select, menús, popovers y sugerencias. */
export const floatingSurface =
  "z-50 rounded-lg border border-border bg-popover text-popover-foreground shadow-medium";

/** Opción dentro de una superficie flotante (Select, menú, sugerencia): mismo alto y resaltado. */
export const floatingItem =
  "relative flex min-h-9 w-full cursor-default select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm outline-hidden transition-colors focus:bg-accent focus:text-accent-foreground data-highlighted:bg-accent data-highlighted:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

/**
 * Sistema de diseño — diálogos. En el celular el diálogo es una hoja que sube desde abajo
 * (ancho completo, esquinas superiores redondeadas, desplazable); desde `sm` es una ventana centrada.
 * AlertDialog usa la misma superficie.
 */
export const dialogSurface = [
  "fixed z-50 grid w-full gap-4 border bg-card text-card-foreground shadow-strong duration-200 outline-hidden",
  "max-h-[92dvh] overflow-y-auto overscroll-contain",
  "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
  // Celular: hoja inferior
  "inset-x-0 bottom-0 rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]",
  "data-[state=open]:slide-in-from-bottom-8 data-[state=closed]:slide-out-to-bottom-8",
  // Tableta y escritorio: ventana centrada
  "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:p-6",
  "sm:data-[state=open]:slide-in-from-bottom-0 sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:zoom-in-95 sm:data-[state=closed]:zoom-out-95",
].join(" ");
