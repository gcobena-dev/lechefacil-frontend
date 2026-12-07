import { Notification } from "@/services/notification-service";

/**
 * Mapeo de rutas del frontend según las rutas definidas en App.tsx
 */
const ROUTES = {
  // Dashboard
  DASHBOARD: "/dashboard",

  // Animals
  ANIMALS: "/animals",
  ANIMAL_DETAIL: (id: string) => `/animals/${id}`,

  // Milk
  MILK_COLLECTION: "/milk/collect",
  MILK_PRICES: "/settings?tab=prices",
  MILK_DELIVERIES: "/milk/deliveries", // Nota: parece que no existe en rutas, usar collect

  // Health
  HEALTH: "/health",

  // Reproduction
  REPRODUCTION: "/reproduction",
  REPRODUCTION_INSEMINATIONS: "/reproduction/inseminations",
  REPRODUCTION_PREGNANCY_CHECKS: "/reproduction/pregnancy-checks",
  REPRODUCTION_SEMEN: "/reproduction/semen",

  // Reports
  REPORTS: "/reports",
} as const;

/**
 * Determina la ruta de navegación según el tipo de notificación
 * y sus datos asociados.
 *
 * @param notification - Objeto de notificación
 * @returns Ruta absoluta para navegar o null si no hay ruta específica
 */
export function getNotificationRoute(
  notification: Notification
): string | null {
  const { type, data } = notification;

  // Scheduled alerts tell where to go themselves (data.route, e.g.
  // "/animals/<id>" for one cow or "/health" for several).
  const explicit = (data as { route?: unknown } | undefined)?.route;
  if (typeof explicit === "string" && explicit.startsWith("/") && !explicit.startsWith("//")) {
    return explicit === "/settings" && type === "scale_unsynced" ? "/settings?tab=dispositivos" : explicit;
  }

  switch (type) {
    // ==================== PRODUCCIÓN DE LECHE ====================
    case "production_recorded":
    case "production_low":
      // Si tiene animal_id, ir al detalle del animal
      if (data?.animal_id) {
        return ROUTES.ANIMAL_DETAIL(data.animal_id);
      }
      // Sino, ir a la colección de leche
      return ROUTES.MILK_COLLECTION;

    case "production_bulk_recorded":
      // Para registro masivo, ir a milk collection con filtros si están disponibles
      if (data?.date && data?.shift) {
        return `${ROUTES.MILK_COLLECTION}?date=${data.date}&shift=${data.shift}`;
      }
      return ROUTES.MILK_COLLECTION;

    // ==================== ENTREGAS DE LECHE ====================
    case "delivery_recorded":
      // Por ahora no hay ruta de deliveries separada, usar milk collection
      // TODO: Cuando se cree la ruta /milk/deliveries, actualizar aquí
      return ROUTES.MILK_COLLECTION;

    // ==================== ANIMALES ====================
    case "animal_created":
    case "animal_updated":
      if (data?.animal_id) {
        return ROUTES.ANIMAL_DETAIL(data.animal_id);
      }
      return ROUTES.ANIMALS;

    // ==================== EVENTOS DE ANIMALES ====================
    case "animal_event_created":
      if (data?.animal_id) {
        return `${ROUTES.ANIMAL_DETAIL(data.animal_id)}?tab=events`;
      }
      return ROUTES.ANIMALS;

    // ==================== REPRODUCCIÓN ====================
    case "pregnancy_check_recorded":
      if (data?.animal_id) {
        return ROUTES.ANIMAL_DETAIL(data.animal_id);
      }
      return ROUTES.REPRODUCTION;

    case "semen_stock_low":
      return ROUTES.REPRODUCTION_SEMEN;

    case "pregnancy_check_due":
      return ROUTES.REPRODUCTION_PREGNANCY_CHECKS;

    case "calving_expected_soon":
      return `${ROUTES.REPRODUCTION_INSEMINATIONS}?pregnancy_status=CONFIRMED`;

    // ==================== EVENTOS DE ANIMALES ====================
    case "animal_birth":
    case "animal_sick":
    case "animal_health_alert":
      // Navegar al detalle del animal si está disponible
      if (data?.animal_id) {
        return ROUTES.ANIMAL_DETAIL(data.animal_id);
      }
      // Sino, ir a la lista de animales
      return ROUTES.ANIMALS;

    // ==================== SALUD ====================
    case "health_checkup_due":
    case "vaccination_due":
      if (data?.animal_id) {
        return ROUTES.ANIMAL_DETAIL(data.animal_id);
      }
      return ROUTES.HEALTH;

    // ==================== PRECIOS ====================
    case "price_updated":
    case "price_change_alert":
      return ROUTES.MILK_PRICES;

    // ==================== MEMBRESÍAS Y SISTEMA ====================
    case "membership_added":
    case "membership_removed":
    case "system":
      return ROUTES.DASHBOARD;

    // ==================== REPORTES ====================
    case "report_generated":
    case "report_ready":
      return ROUTES.REPORTS;

    // ==================== DEFAULT ====================
    default:
      // Si no reconocemos el tipo, intentar navegar según los datos
      if (data?.animal_id) {
        return ROUTES.ANIMAL_DETAIL(data.animal_id);
      }

      // Fallback al dashboard
      return ROUTES.DASHBOARD;
  }
}

/**
 * Verifica si una notificación tiene una ruta válida
 */
export function hasNotificationRoute(notification: Notification): boolean {
  return getNotificationRoute(notification) !== null;
}

/**
 * Obtiene el tipo de badge visual según el tipo de notificación
 */
export function getNotificationBadgeVariant(
  type: string,
  data?: Record<string, unknown>
): "default" | "destructive" | "secondary" | "outline" {
  switch (type) {
    case "production_low":
    case "animal_sick":
    case "health_checkup_due":
    case "vaccination_due":
    case "semen_stock_low":
    case "pregnancy_check_due":
    case "health_protocol_due":
    case "milking_not_recorded":
      return "destructive";

    case "pregnancy_check_recorded": {
      const result = data?.result as string | undefined;
      if (result === "OPEN" || result === "LOST") return "destructive";
      return "default";
    }

    case "delivery_recorded":
    case "animal_birth":
    case "animal_created":
      return "default";

    case "production_recorded":
    case "production_bulk_recorded":
    case "price_updated":
    case "animal_updated":
    case "animal_event_created":
    case "calving_expected_soon":
      return "secondary";

    default:
      return "outline";
  }
}

/**
 * Obtiene el color del icono según el tipo de notificación
 */
export function getNotificationIconColor(type: string): string {
  switch (type) {
    case "production_low":
    case "animal_sick":
    case "health_checkup_due":
    case "semen_stock_low":
    case "pregnancy_check_due":
      return "text-destructive";

    case "delivery_recorded":
    case "animal_birth":
    case "animal_created":
      return "text-success";

    case "production_recorded":
    case "production_bulk_recorded":
    case "animal_updated":
    case "animal_event_created":
    case "pregnancy_check_recorded":
      return "text-info";

    case "price_updated":
    case "price_change_alert":
    case "calving_expected_soon":
      return "text-warning";

    default:
      return "text-muted-foreground";
  }
}

/**
 * Obtiene una etiqueta legible para el tipo de notificación
 */
export function getNotificationTypeLabel(type: string): string {
  const labels: Record<string, string> = {
    production_recorded: "Producción",
    production_low: "Producción baja",
    production_bulk_recorded: "Registro masivo",
    delivery_recorded: "Entrega",
    animal_created: "Nueva vaca",
    animal_updated: "Vaca actualizada",
    animal_event_created: "Evento de vaca",
    animal_birth: "Nacimiento",
    animal_sick: "Animal enfermo",
    animal_health_alert: "Alerta de salud",
    health_checkup_due: "Chequeo pendiente",
    vaccination_due: "Vacunación pendiente",
    price_updated: "Precio actualizado",
    price_change_alert: "Cambio de precio",
    membership_added: "Nuevo miembro",
    membership_removed: "Miembro removido",
    system: "Sistema",
    report_generated: "Reporte listo",
    report_ready: "Reporte disponible",
    pregnancy_check_recorded: "Chequeo de preñez",
    semen_stock_low: "Stock de semen bajo",
    pregnancy_check_due: "Chequeos pendientes",
    calving_expected_soon: "Parto próximo",
    withdrawal_ending: "Fin de retiro",
    health_protocol_due: "Protocolo por aplicar",
    dry_off_due: "Secado",
    heat_expected: "Celo esperado",
    open_too_long: "Días abiertos",
    scale_unsynced: "Balanza sin sincronizar",
    milking_not_recorded: "Ordeño sin registrar",
  };

  return labels[type] || type;
}
