# Sistema de diseño "Campo" — LecheFacil

Referencia viva en la app: **`/design-system`** (no está en el menú). Todo lo nuevo se construye con estas piezas. Si algo no existe, se agrega aquí primero y después se usa en las páginas.

## Principios

1. **Un mismo componente se ve igual en todas las pantallas.** Ningún desplegable, campo, diálogo o título se estiliza a mano en una página.
2. **Legible a pleno sol y usable con una mano.** Los controles miden 44 px. Las cifras usan dígitos tabulares. Se usan superficies neutras con buen contraste.
3. **El color tiene significado.** El verde es la marca y la acción principal. Los estados usan `success`, `warning`, `destructive` e `info`. No se usan colores de Tailwind sueltos (`text-amber-600`, `bg-green-100`…).
4. **Se diseña para el celular primero.** Todo funciona desde 360 px. Desde `sm` (640 px) se reparte en columnas.

## Tokens (`src/index.css`)

| Grupo | Tokens | Uso |
|---|---|---|
| Superficies | `background`, `card`, `popover`, `muted` | Fondo de la app, tarjetas y controles, menús, zonas secundarias |
| Texto | `foreground`, `muted-foreground` | Texto principal y texto secundario o ayudas |
| Marca | `primary` (+ `-hover`, `-light`), `accent` | Botón principal, enlaces, opción resaltada |
| Estados | `success`, `warning`, `destructive`, `info` | Fondos y rellenos sólidos |
| Texto de estado | `*-strong` (`text-warning-strong`…) | Texto sobre un fondo tonal (`bg-warning/15`). Cumple AA |
| Gráficos | `chart-1`…`chart-8` | Series. Nunca se usan como estados |
| Radios | `rounded-control` (8 px) en controles, `rounded-lg` en menús, `rounded-xl` en tarjetas y diálogos | |
| Sombras | `shadow-soft` en tarjetas, `shadow-medium` en lo flotante, `shadow-strong` en diálogos y avisos | |

Modo oscuro: los mismos nombres de token cambian de valor en `.dark`. No se escriben clases `dark:` para colores de marca o de estado.

## Estructura de página

```tsx
<Page>                                   {/* width: "wide" (listas) | "default" | "narrow" (formularios) */}
  <PageHeader title="Animales" description="48 en lactancia" back="/" actions={<Button>…</Button>} />
  <FilterBar>                            {/* búsqueda + Selects size="sm" */}
  <Card>…</Card>
</Page>
```

- `Page`, `PageHeader`, `SectionHeader` y `FilterBar` están en `@/components/ui/page`.
- El relleno lateral lo pone `AppLayout`. Las páginas no agregan `px-4`, `container`, `p-6` ni `max-w-*`.
- Hay **un solo `<h1>` por página, y lo pone `PageHeader`**. Los títulos de sección usan `SectionHeader` o `CardTitle`.

## Formularios

| Necesito | Componente |
|---|---|
| Texto o número | `Input` (`inputMode="decimal"` para litros, kilos y dinero) |
| Elegir de una lista cerrada | `Select` (`SelectTrigger` mide lo mismo que `Input`) |
| Texto libre con sugerencias | `Autocomplete` |
| Fecha | `DateInput` (selector nativo, con el mismo aspecto que `Input`) |
| Varias etiquetas | `TagInput` |
| Texto largo | `Textarea` |
| Sí/no inmediato | `Switch`. En una lista de opciones, `Checkbox` |
| Etiqueta, ayuda y error | `Field` (+ `FieldGrid cols={2}`). Con react-hook-form, `ui/form`, que se ve igual |

- **Tamaños:** `size="default"` (44 px) en formularios. `size="sm"` (36 px) en filtros y barras, igual que `Button size="sm"`. No se fija `h-*` con `className`. Solo se ajusta el ancho (`sm:w-44`).
- **Errores:** `aria-invalid` en el control pinta el borde en rojo. El mensaje va en `Field error`.
- **Botones de un formulario:** abajo a la derecha. El principal va al final. En el celular ocupan todo el ancho (`DialogFooter` ya lo hace).

## Superficies

- **`Card`:** relleno de 16 px en el celular y 24 px desde `sm` (variable `--card-p`). Para cifras se usa **`StatCard`**, no una `Card` armada a mano.
- **`Dialog` y `AlertDialog`:** en el celular son una hoja que sube desde abajo; desde `sm`, una ventana centrada. El ancho se cambia solo con `sm:max-w-md|lg|2xl`. Ya se desplazan solos: no se agrega `max-h` ni `overflow`.
- **Confirmar o borrar:** `ConfirmDialog` (`destructive` para lo irreversible). Nunca `window.confirm`.
- **Menús, listas, popovers y sugerencias:** `floatingSurface` y `floatingItem` en `ui/control.ts`. Todos tienen la misma sombra, el mismo radio y opciones de 36 px.
- **Avisos:** un solo sistema (Sonner). Se usa `toast({ title, description, variant })` (hook `use-toast`) o `toast.success/error` de `sonner`.
- **`Tabs`:** en el celular la lista se desplaza de lado; no se parte en filas. No se agrega `grid grid-cols-*` a `TabsList`.

## Datos y estados

- **`Badge`:**
  - `success` para sana, preñada o completado;
  - `warning` para retiro, por vencer o atención;
  - `destructive` para urgente, mastitis o error;
  - `info` para servida o en proceso;
  - `muted` para seca o inactiva;
  - `outline` para etiquetas como el lote.
  - `solid` (rojo lleno) solo para el contador de urgentes.
- **`Table`:** se usa en escritorio. En el celular, una lista de tarjetas (`md:hidden` / `hidden md:block`) con la misma información. Los números van alineados a la derecha.
- **`EmptyState`:** se muestra cuando una lista no tiene datos (`size="sm"` dentro de una tarjeta o pestaña). Lleva un icono, una frase y, si aplica, la acción para crear el primero.
- **Carga:** `Skeleton` con la forma del contenido. Un `Loader2` girando solo va dentro de un botón mientras guarda.

## Responsivo

| Ancho | Qué cambia |
|---|---|
| < 640 px | Una columna, navegación inferior, diálogos como hoja, filtros apilados, botones de acción a todo el ancho |
| ≥ 640 (`sm`) | Formularios en 2 columnas, filtros en línea, diálogos centrados |
| ≥ 768 (`md`) | Menú lateral, tablas en lugar de tarjetas |
| ≥ 1024 (`lg`) | Tableros en 3 o 4 columnas |

## Checklist para una pantalla nueva

- [ ] La página está dentro de `Page` y tiene `PageHeader`. Ningún `h1` está hecho a mano.
- [ ] Los controles son del sistema. Ninguna altura o color está fijado a mano.
- [ ] Los estados usan `Badge` con su variante. Los colores son tokens.
- [ ] Están cubiertos los estados de vacío y de carga.
- [ ] Se revisó a 390 px y a 1440 px.
- [ ] Los textos están en `src/locales` (i18n).
