export default {
  // Main title and description
  title: "Reportes",
  subtitle: "Análisis y reportes de la finca",

  // Actions
  exportAll: "Exportar Todo",
  generateReport: "Generar Reporte",
  download: "Descargar",
  generating: "Generando...",

  // Report types
  productionReport: "Reporte de Producción",
  productionDescription:
    "Análisis de producción diaria, semanal y mensual de leche",

  financialReport: "Reporte Financiero",
  financialDescription: "Ingresos, gastos y rentabilidad por período",

  animalsReport: "Reporte de Animales",
  animalsDescription: "Inventario, rendimiento y estadísticas del ganado",

  healthReport: "Reporte de Salud",
  healthDescription: "Estado sanitario del ganado y tratamientos aplicados",

  // Report parameters dialog
  parametersTitle: "Parámetros del Reporte",
  selectPeriod: "Seleccionar Período",
  dateFrom: "Fecha Desde",
  dateTo: "Fecha Hasta",
  period: "Período",
  format: "Formato",

  // Period options
  daily: "Diario",
  weekly: "Semanal",
  monthly: "Mensual",

  // Format options
  pdf: "PDF",
  json: "JSON",

  // Form labels
  required: "Requerido",
  optional: "Opcional",
  selectOption: "Seleccione una opción",
  reportsGenerated_one: "Se generó {{count}} reporte",
  reportsGenerated_other: "Se generaron {{count}} reportes",
  tabProduction: "Producción",
  tabFinancial: "Financiero",
  tabHealth: "Salud",
  tabAnimals: "Animales",
  deliveryRevenue: "Ingresos por entregas",
  litersDeliveredShort: "Litros entregados",
  pricePerDeliveredLiter: "Precio promedio por litro entregado",
  productionValue: "Valor de lo ordeñado",
  productionValueHint: "{{liters}} L al precio vigente (estimado, no es dinero cobrado)",
  byBuyer: "Ingresos por comprador",
  noDeliveriesInRange: "No hay entregas en este período.",
  healthEvents: "Eventos de salud",
  animalsAttended: "Animales atendidos",
  healthCost: "Costo sanitario",
  inWithdrawalToday: "En retiro de leche hoy",
  eventsByType: "Eventos por tipo",
  withdrawalsNow: "Animales en retiro de leche",
  noWithdrawals: "Ningún animal está en retiro de leche.",
  until: "hasta el {{date}}",
  latestEvents: "Últimos eventos del período",
  noHealthEventsInRange: "No hay eventos de salud en este período.",
  filterLabels: "Etiquetas",
  filterBreeds: "Razas",
  filterLots: "Lotes",
  filterStatuses: "Estados",
  selectAnimalPlaceholder: "Seleccionar animal...",
  selectLabelPlaceholder: "Seleccionar etiqueta...",
  selectPlaceholder: "Seleccionar...",
  tagColumn: "Arete",

  // Messages
  reportGeneratedSuccess: "Reporte generado exitosamente",
  reportsGeneratedSuccess: "reportes generados exitosamente",
  reportGenerationError: "Error al generar el reporte",

  productionReportSuccess: "Reporte de producción generado exitosamente",
  productionReportError: "Error al generar reporte de producción",

  financialReportSuccess: "Reporte financiero generado exitosamente",
  financialReportError: "Error al generar reporte financiero",

  animalsReportSuccess: "Reporte de animales generado exitosamente",
  animalsReportError: "Error al generar reporte de animales",

  healthReportSuccess: "Reporte de salud generado exitosamente",
  healthReportError: "Error al generar reporte de salud",

  exportAllSuccess: "Se generaron",
  exportAllError: "Error al exportar reportes",

  // Loading states
  loadingDefinitions: "Cargando definiciones de reportes...",
  generatingReport: "Generando reporte...",
  exportingAll: "Exportando todos los reportes...",

  // Error states
  errorLoadingDefinitions: "Error al cargar las definiciones de reportes",
  noDefinitionsAvailable: "No hay definiciones de reportes disponibles",

  // Dialog actions
  generate: "Generar",
  cancel: "Cancelar",
  close: "Cerrar",

  // Parameter validation
  dateFromRequired: "La fecha desde es requerida",
  dateToRequired: "La fecha hasta es requerida",
  invalidDateRange: "La fecha hasta debe ser posterior a la fecha desde",

  // Default periods
  today: "Hoy",
  lastWeek: "Última Semana",
  lastMonth: "Último Mes",
  last3Months: "Últimos 3 Meses",
  thisYear: "Este Año",

  // Report status
  completed: "Completado",
  failed: "Fallido",
  inProgress: "En Progreso",

  // New report tabs system
  viewData: "Ver Datos",
  downloadPDF: "Descargar PDF",
  filters: "Filtros",
  showFilters: "Mostrar filtros",
  hideFilters: "Ocultar filtros",
  summary: "Resumen",
  charts: "Gráficos",
  tables: "Tablas",
  dailyDetail: "Detalle Diario",
  sortByColumn: "Ordenar por esta columna",
  sortedAscending: "orden ascendente",
  sortedDescending: "orden descendente",
  viewMode: "Modo de vista",
  cards: "Tarjetas",
  table: "Tabla",

  // Production specific
  totalLiters: "Total de Litros",
  totalRecords: "Total de Registros",
  avgPerRecord: "Promedio por Registro",
  topProducers: "Top Productores",
  dailyProduction: "Producción Diaria",
  weeklyProduction: "Producción Semanal",
  monthlyProduction: "Producción Mensual",

  // Animals specific
  totalAnimals: "Total de Animales",
  activeAnimals: "Animales Activos",
  inactiveAnimals: "Animales Inactivos",
  animalPerformance: "Rendimiento de Animales",
  animalStatus: "Estado",
  recordsCount: "Número de Registros",

  // Filter options
  selectAnimals: "Seleccionar Animales",
  allAnimals: "Todos los Animales",
  includeInactiveAnimals: "Incluir Animales Inactivos",
  dateRange: "Rango de Fechas",

  // Chart labels
  litersLabel: "Litros",
  dateLabel: "Fecha",
  animalLabel: "Animal",
  noDataAvailable: "No hay datos disponibles",
  totalRevenue: "Ingresos Totales",
  dayOfWeek: "Día",
  litersProduced: "Litros Producidos",
  litersDelivered: "Litros Entregados",
  difference: "Diferencia",
  delivered: "Entregados",
  produced: "Producidos",

  // Chart specific labels
  animalStatusDistribution: "Distribución de Estados de Animales",
  topPerformers: "Mejores Productores",
  averageProduction: "Producción Promedio",
  noAnimalsDataForCharts:
    "No hay datos de animales disponibles para mostrar gráficos",

  // Totals
  total: "Total",
  records: "registros",
  totalOverall: "Total general",

  // UI snippets
  showingAnimalsRange: "Mostrando {{start}}-{{end}} de {{total}} animales",
  revenue: "Ingresos",

  marginReport: "Margen: ingreso sobre el costo de alimento",
  lowProducers: {
    title: "Vacas de baja producción",
    description: "Vacas en ordeño que dan menos leche que las vacas con días de lactancia parecidos (promedio de los últimos 14 días).",
    loadError: "No se pudo cargar el ranking de baja producción",
    empty: "No hay vacas por debajo de sus pares, o faltan ordeños recientes para comparar.",
    perDay: "{{liters}} L/día",
    vsSimilar: "vs {{liters}} L/día de vacas con días en leche similares",
    vsHerd: "vs {{liters}} L/día del hato en ordeño",
    footer: "Comparadas {{total}} vacas en ordeño con al menos 3 ordeños en los últimos 14 días.",
  },
};
