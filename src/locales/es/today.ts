export default {
  title: "Hoy",
  loadError: "No se pudo cargar lo pendiente de hoy",
  retry: "Reintentar",
  refresh: "Actualizar",
  registerMilking: "Registrar ordeño",
  registerMilkingShort: "Ordeño",

  // KPIs
  kpiLitersToday: "Litros hoy",
  kpiLitersYesterday: "Ayer: {{liters}} L",
  kpiSellable: "Leche vendible",
  kpiDiscarded: "Descartada (retiro): {{liters}} L",
  kpiNoDiscarded: "Sin leche descartada",
  kpiMilked: "Vacas ordeñadas",
  kpiHerd: "de {{count}} animales del hato",
  kpiRevenue: "Valor leche vendible",
  kpiInfoDiscarded:
    "La leche de vacas en retiro (por tratamientos) no se vende: se descuenta de lo vendible.",

  // Sections
  pendingTitle: "Pendientes",
  pendingCount_one: "{{count}} pendiente",
  pendingCount_other: "{{count}} pendientes",
  severity: {
    critical: "Urgente",
    warning: "Atención",
    info: "Para hoy",
  },
  showAll: "Ver todos ({{count}})",
  showLess: "Ver menos",
  allClearTitle: "¡Todo al día!",
  allClearText: "No hay pendientes para hoy. Buen trabajo.",
  device: "Balanza",
  dueOn: "Fecha: {{date}}",

  // Row actions
  action: {
    openAnimal: "Ver ficha",
    pregnancyCheck: "Chequeo",
    pregnancyCheckLong: "Registrar chequeo de preñez",
    dryOff: "Secado",
    dryOffLong: "Registrar secado",
    calving: "Parto",
    calvingLong: "Registrar parto",
    service: "Servicio",
    serviceLong: "Registrar servicio",
    milking: "Ordeño {{shift}}",
    milkingLong: "Registrar ordeño de la {{shift}}",
    applyProtocol: "Aplicar",
    applyProtocolLong: "Aplicar protocolo",
    applyDose: "Aplicar dosis",
    udderTest: "Prueba",
    udderTestLong: "Registrar prueba de ubre",
    devices: "Ver balanzas",
    health: "Salud",
  },
  shift: {
    AM: "mañana",
    PM: "tarde",
  },

  // Trend
  trendTitle: "Leche del hato, últimos 30 días",
  trendDescription: "Litros por día: vendible y descartada por retiro",
  trendSellable: "Vendible",
  trendDiscarded: "Descartada",
  trendEmpty: "No hay ordeños registrados en los últimos 30 días.",
  trendTotal: "Total 30 días: {{liters}} L",

  // Daily summary (WhatsApp)
  share: "Compartir resumen",
  shareCopied: "Resumen copiado",
  shareCopiedText: "Pégalo en WhatsApp.",
  shareError: "No se pudo preparar el resumen",
};
