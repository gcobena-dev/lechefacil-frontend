// Referencia viva del sistema de diseño (ruta /design-system, fuera del menú).
// Documentación para quien desarrolla: los textos van directos, sin i18n.
import { useState } from "react";
import { Beef, Download, Inbox, Milk, Plus, Search, Syringe, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { Page, PageHeader, SectionHeader, FilterBar } from "@/components/ui/page";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import { Field, FieldGrid } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Autocomplete } from "@/components/ui/autocomplete";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";

const COLORES = [
  ["primary", "Marca y acción principal"],
  ["secondary", "Acción secundaria (tierra)"],
  ["success", "Sano, completado, preñada"],
  ["warning", "Atención, por vencer, retiro"],
  ["destructive", "Urgente, error, borrar"],
  ["info", "Información, en proceso"],
  ["muted", "Superficies y texto secundario"],
  ["accent", "Resaltado de opciones y menús"],
] as const;

function Muestra({ titulo, nota, children }: { titulo: string; nota?: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{titulo}</CardTitle>
        {nota && <CardDescription>{nota}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

export default function DesignSystem() {
  const [raza, setRaza] = useState("");
  const [confirmar, setConfirmar] = useState(false);

  return (
    <Page>
      <PageHeader
        title="Sistema de diseño"
        description="Componentes y reglas de LecheFacil. Todo lo nuevo parte de aquí; ver DESIGN_SYSTEM.md."
        actions={
          <>
            <Button variant="outline">
              <Download /> Exportar
            </Button>
            <Button>
              <Plus /> Nuevo
            </Button>
          </>
        }
      />

      <SectionHeader title="Fundamentos" description="Colores con significado; el verde es marca y acción, no relleno." />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {COLORES.map(([c, nota]) => (
          <div key={c} className="overflow-hidden rounded-lg border">
            <div className="h-14" style={{ background: `hsl(var(--${c}))` }} />
            <div className="p-2">
              <p className="text-sm font-medium">{c}</p>
              <p className="text-xs text-muted-foreground">{nota}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Muestra titulo="Tipografía" nota="Inter. Cifras tabulares en datos.">
          <p className="text-2xl font-bold tracking-tight sm:text-3xl">Título de página (PageHeader)</p>
          <p className="text-lg font-semibold tracking-tight">Título de sección (SectionHeader)</p>
          <p className="text-base font-semibold sm:text-lg">Título de tarjeta (CardTitle)</p>
          <p className="text-sm">Texto de cuerpo, 14 px en escritorio y 16 px en campos del celular.</p>
          <p className="text-sm text-muted-foreground">Texto secundario y ayudas.</p>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Etiqueta de métrica</p>
        </Muestra>

        <Muestra titulo="Botones" nota="44 px por defecto (táctil), 36 px en barras y filtros.">
          <div className="flex flex-wrap gap-2">
            <Button>Guardar</Button>
            <Button variant="secondary">Secundario</Button>
            <Button variant="outline">Contorno</Button>
            <Button variant="ghost">Fantasma</Button>
            <Button variant="destructive">Borrar</Button>
            <Button variant="link">Enlace</Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm">Pequeño</Button>
            <Button size="sm" variant="outline">
              <Syringe /> Con icono
            </Button>
            <Button size="icon" variant="outline" aria-label="Buscar">
              <Search />
            </Button>
            <Button disabled>Deshabilitado</Button>
          </div>
        </Muestra>
      </div>

      <Muestra
        titulo="Controles de formulario"
        nota="Input, Select, Autocomplete, DateInput y Textarea comparten alto, borde, radio y foco (control.ts)."
      >
        <FieldGrid cols={3}>
          <Field label="Nombre" htmlFor="ds-nombre" hint="Como la llaman en la finca" required>
            <Input id="ds-nombre" placeholder="La Torre" />
          </Field>
          <Field label="Raza" htmlFor="ds-raza">
            <Autocomplete id="ds-raza" value={raza} onChange={setRaza} suggestions={["Holstein", "Jersey", "Brown Swiss", "Criolla"]} placeholder="Escribe o elige" />
          </Field>
          <Field label="Lote">
            <Select>
              <SelectTrigger>
                <SelectValue placeholder="Elige un lote" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ordeno">Ordeño</SelectItem>
                <SelectItem value="secas">Secas</SelectItem>
                <SelectItem value="vaconas">Vaconas</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Fecha" htmlFor="ds-fecha">
            <DateInput id="ds-fecha" />
          </Field>
          <Field label="Litros" htmlFor="ds-litros" error="Debe ser mayor que cero">
            <Input id="ds-litros" inputMode="decimal" aria-invalid defaultValue="-2" />
          </Field>
          <Field label="Deshabilitado">
            <Input disabled value="Solo lectura" readOnly />
          </Field>
        </FieldGrid>
        <Field label="Notas" htmlFor="ds-notas">
          <Textarea id="ds-notas" placeholder="Observaciones" />
        </Field>
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2">
            <Checkbox id="ds-check" />
            <Label htmlFor="ds-check">Casilla</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="ds-switch" />
            <Label htmlFor="ds-switch">Interruptor</Label>
          </div>
        </div>
      </Muestra>

      <Muestra titulo="Barra de filtros" nota="Controles size=&quot;sm&quot;. Apilada en el celular, en línea desde sm.">
        <FilterBar>
          <Input size="sm" placeholder="Buscar por nombre o arete" />
          <Select>
            <SelectTrigger size="sm" className="sm:w-44">
              <SelectValue placeholder="Estado" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="lact">En lactancia</SelectItem>
              <SelectItem value="seca">Seca</SelectItem>
            </SelectContent>
          </Select>
          <DateInput size="sm" className="sm:w-40" />
          <Button size="sm" variant="outline">
            Limpiar
          </Button>
        </FilterBar>
      </Muestra>

      <div className="grid gap-4 lg:grid-cols-2">
        <Muestra titulo="Estados (Badge)" nota="Tonos suaves para estado; sólidos solo para énfasis.">
          <div className="flex flex-wrap gap-2">
            <Badge variant="success">Preñada</Badge>
            <Badge variant="warning">En retiro</Badge>
            <Badge variant="destructive">Mastitis</Badge>
            <Badge variant="info">Servida</Badge>
            <Badge variant="muted">Seca</Badge>
            <Badge variant="outline">Lote Ordeño</Badge>
            <Badge>Nuevo</Badge>
          </div>
        </Muestra>

        <Muestra titulo="Superficies flotantes" nota="Menús, listas y popovers: misma sombra, radio y alto de opción.">
          <div className="flex flex-wrap gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">Menú de acciones</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>Vaca 028</DropdownMenuLabel>
                <DropdownMenuItem>
                  <Milk /> Registrar ordeño
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Syringe /> Registrar tratamiento
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-destructive focus:text-destructive">Dar de baja</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="outline">Diálogo</Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Registrar pesaje</DialogTitle>
                  <DialogDescription>En el celular sube desde abajo; en pantallas grandes, centrado.</DialogDescription>
                </DialogHeader>
                <FieldGrid>
                  <Field label="Peso (kg)">
                    <Input inputMode="decimal" />
                  </Field>
                  <Field label="Fecha">
                    <DateInput />
                  </Field>
                </FieldGrid>
                <DialogFooter>
                  <Button variant="outline">Cancelar</Button>
                  <Button>Guardar</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            <Button variant="outline" onClick={() => setConfirmar(true)}>
              Confirmación
            </Button>
            <Button variant="outline" onClick={() => toast.success("Ordeño guardado", { description: "12 vacas, 184 L" })}>
              Aviso
            </Button>
          </div>
        </Muestra>
      </div>

      <SectionHeader title="Datos" description="StatCard para cifras; Table en escritorio; EmptyState cuando no hay nada." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Litros hoy" value="1.284" unit="L" trend="up" trendValue="+4%" hint="vs. ayer" icon={Milk} />
        <StatCard label="En lactancia" value="48" icon={Beef} />
        <StatCard label="Leche descartada" value="36" unit="L" trend="up" trendValue="+12 L" invertTrendColor />
        <StatCard label="Margen / L" value="$0,21" icon={TrendingUp} info="Precio de la leche menos el costo de alimentación por litro." />
      </div>

      <Tabs defaultValue="tabla">
        <TabsList>
          <TabsTrigger value="tabla">Tabla</TabsTrigger>
          <TabsTrigger value="vacio">Vacío</TabsTrigger>
          <TabsTrigger value="cargando">Cargando</TabsTrigger>
        </TabsList>
        <TabsContent value="tabla">
          <Card className="overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vaca</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Litros</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ["036 · Pinta", "Preñada", "success", "18,4"],
                  ["028 · La Torre #2", "En retiro", "warning", "12,0"],
                  ["009 · Machorra", "Servida", "info", "15,2"],
                ].map(([v, e, tono, l]) => (
                  <TableRow key={v}>
                    <TableCell className="font-medium">{v}</TableCell>
                    <TableCell>
                      <Badge variant={tono as "success" | "warning" | "info"}>{e}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{l}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>
        <TabsContent value="vacio">
          <Card>
            <EmptyState icon={Inbox} title="Todavía no hay pesajes" description="Registra el primero para ver la ganancia diaria." action={<Button><Plus /> Registrar pesaje</Button>} />
          </Card>
        </TabsContent>
        <TabsContent value="cargando">
          <Card className="space-y-3 p-4 sm:p-6">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </Card>
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmar}
        onOpenChange={setConfirmar}
        title="¿Borrar este ordeño?"
        description="Se quitará de los totales del día. No se puede deshacer."
        destructive
        onConfirm={() => setConfirmar(false)}
      />
    </Page>
  );
}
