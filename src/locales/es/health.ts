export default {
  // Títulos
  healthTitle: "Gestión de Salud",
  healthHistory: "Historial de Salud",
  addHealthEvent: "Registrar Evento de Salud",
  editHealthEvent: "Editar Evento de Salud",

  // Tipos de eventos
  vaccination: "Vacunación",
  treatment: "Tratamiento",
  checkup: "Revisión",
  vetObservation: "Observación",
  emergency: "Emergencia",
  illness: "Enfermedad",
  injury: "Lesión",
  surgery: "Cirugía",
  reproduction: "Reproducción",
  other: "Otro",

  // Campos del formulario
  eventType: "Tipo de Evento",
  animal: "Animal",
  date: "Fecha",
  veterinarian: "Veterinario",
  diagnosis: "Diagnóstico",
  treatmentDescription: "Tratamiento",
  medication: "Medicamento",
  dosage: "Dosis",
  duration: "Duración",
  nextCheckup: "Próxima Revisión",
  cost: "Costo",
  notes: "Observaciones",

  // Estados de salud
  healthy: "Saludable",
  sick: "Enfermo",
  recovering: "En Recuperación",
  chronic: "Crónico",
  quarantine: "Cuarentena",

  // Vacunas comunes
  brucellosis: "Brucelosis",
  footMouth: "Fiebre Aftosa",
  anthrax: "Ántrax",
  rabies: "Rabia",
  clostridial: "Clostridial",

  // Enfermedades comunes
  mastitis: "Mastitis",
  lameness: "Cojera",
  diarrhea: "Diarrea",
  pneumonia: "Neumonía",
  ketosis: "Cetosis",
  milkFever: "Fiebre de Leche",

  // Medicamentos
  antibiotic: "Antibiótico",
  antiInflammatory: "Antiinflamatorio",
  analgesic: "Analgésico",
  vitamin: "Vitamina",
  mineral: "Mineral",
  hormone: "Hormona",

  // Unidades
  days: "días",
  ml: "ml",
  mg: "mg",
  grams: "gramos",
  cc: "cc",

  // Placeholders
  diagnosisPlaceholder: "Descripción del diagnóstico...",
  treatmentPlaceholder: "Descripción del tratamiento...",
  medicationPlaceholder: "Nombre del medicamento",
  dosagePlaceholder: "Ej: 10ml cada 12 horas",
  costPlaceholder: "Ej: 150.00",

  // Mensajes
  eventRecorded: "Evento de salud registrado correctamente",
  eventUpdated: "Evento de salud actualizado correctamente",
  eventDeleted: "Evento de salud eliminado correctamente",
  deleteTitle: "Eliminar evento de salud",
  deleteDescription:
    "Se eliminará este registro de salud. Si tenía días de retiro, el retiro del animal se recalcula. Esta acción no se puede deshacer.",
  deleteError: "No se pudo eliminar el evento de salud",
  selectAnimal: "Selecciona un animal",
  selectEventType: "Selecciona el tipo de evento",

  // Alertas
  vaccinesDue: "Vacunas Pendientes",
  treatmentsDue: "Tratamientos Pendientes",
  checkupsDue: "Revisiones Pendientes",
  quarantineAnimals: "Animales en Cuarentena",

  // Reportes
  healthSummary: "Resumen de Salud",
  vaccineSchedule: "Calendario de Vacunas",
  treatmentHistory: "Historial de Tratamientos",
  healthCosts: "Costos de Salud",
  mortalityRate: "Tasa de Mortalidad",

  // Nuevos componentes
  healthStatus: "Estado de Salud",
  inWithdrawal: "En Retiro",
  withdrawalPeriod: "Período de Retiro",
  until: "Hasta",
  noActiveWithdrawal: "Sin retiro activo",
  noHealthEvents: "No hay eventos de salud registrados",
  startRegistering:
    "Comienza registrando vacunas, tratamientos u observaciones",
  registerEvent: "Registrar evento",
  loadingEvents: "Cargando eventos...",
  withdrawalAlert: "ANIMAL EN PERÍODO DE RETIRO",
  doNotMilkUntil: "NO ordeñar hasta",
  doNotMilk: "NO ordeñar",
  thisAnimal: "este animal",
  daysRemaining: "Quedan",
  day: "día",

  // Formularios
  newVaccination: "Nueva Vacunación",
  newTreatment: "Nuevo Tratamiento",
  newObservation: "Nueva Observación Veterinaria",
  newEmergency: "Nueva Emergencia",
  dateAndTime: "Fecha y hora",
  startDateAndTime: "Fecha y hora de inicio",
  vaccineName: "Nombre de la vacuna",
  vaccineNamePlaceholder: "ej: Vacuna Brucelosis",
  requiresNextDose: "Requiere próxima dosis",
  nextDoseDate: "Fecha de próxima dosis",
  veterinarianPlaceholder: "Nombre del veterinario",
  notesPlaceholder: "Observaciones, lote, etc...",
  costOptional: "Costo (opcional)",
  save: "Guardar",
  saving: "Guardando...",
  saveVaccination: "Guardar vacunación",
  saveTreatment: "Guardar tratamiento",
  saveObservation: "Guardar observación",
  saveEmergency: "Guardar emergencia",
  cancel: "Cancelar",

  // Tratamiento
  medicationRequired: "Medicamento",
  treatmentDuration: "Duración del tratamiento (días)",
  durationPlaceholder: "Ej: 5",
  requiresWithdrawal: "Requiere período de retiro de leche",
  withdrawalDaysAfter: "Días de retiro después del tratamiento",
  withdrawalDaysPlaceholder: "Ej: 3",
  estimatedWithdrawalEnd: "Fecha estimada de fin de retiro",
  doNotMilkUntilDate: "No ordeñar este animal hasta esa fecha",
  symptomsSeverity: "Síntomas, observaciones, etc...",

  // Observación y Emergencia
  observations: "Observaciones",
  observationsPlaceholder: "Describe las observaciones realizadas...",
  emergencyDescription: "Descripción de la emergencia",
  emergencyPlaceholder:
    "Describe qué sucedió, síntomas, tratamiento aplicado, etc...",
  veterinarianWhoAttended: "Nombre del veterinario que atendió",
  emergencyAlert:
    "Este registro es para emergencias veterinarias. Asegúrate de incluir todos los detalles relevantes del incidente.",

  // Selector de tipo
  vaccinationLabel: "Vacunación",
  vaccinationDescription: "Registrar aplicación de vacuna",
  treatmentLabel: "Tratamiento",
  treatmentTypeDescription: "Registrar tratamiento médico",
  observationLabel: "Observación",
  observationDescription: "Chequeo veterinario",
  emergencyLabel: "Emergencia",
  emergencyTypeDescription: "Atención urgente",

  // Página de registro
  registerHealthEvent: "Registrar Evento de Salud",
  back: "Volver",
  changeEventType: "Cambiar tipo de evento",
  animalColon: "Animal:",
  loading: "Cargando...",
  animalNotFound: "Animal no encontrado",

  // Tarjeta de evento
  nextDose: "Próxima dosis",
  vaccine: "Vacuna",
  withdrawal: "Retiro",
  withdrawalPeriodLabel: "Período de Retiro",
  doNotMilkUntilLabel: "No ordeñar hasta",

  // Mensajes
  vaccinationRegistered: "Vacunación registrada",
  vaccinationSavedSuccess: "La vacunación se ha guardado correctamente",
  treatmentRegistered: "Tratamiento registrado",
  treatmentSavedSuccess: "El tratamiento se ha guardado correctamente",
  observationRegistered: "Observación registrada",
  observationSavedSuccess:
    "La observación veterinaria se ha guardado correctamente",
  emergencyRegistered: "Emergencia registrada",
  emergencySavedSuccess: "El evento de emergencia se ha guardado correctamente",
  error: "Error",
  errorSavingVaccination: "No se pudo registrar la vacunación",
  errorSavingTreatment: "No se pudo registrar el tratamiento",
  errorSavingObservation: "No se pudo registrar la observación",
  errorSavingEmergency: "No se pudo registrar la emergencia",

  // Edición de eventos
  editVaccination: "Editar Vacunación",
  editTreatment: "Editar Tratamiento",
  editObservation: "Editar Observación",
  editEmergency: "Editar Emergencia",
  healthRecordNotFound: "Registro de salud no encontrado",
  healthRecordUpdated: "Registro actualizado",
  healthRecordUpdateSuccess:
    "El registro de salud se ha actualizado correctamente",
  errorUpdatingHealthRecord: "No se pudo actualizar el registro",
  saveChanges: "Guardar cambios",

  // Pantalla Salud (todo el hato)
  pageTitle: "Salud",
  pageSubtitle: "Vacunas, tratamientos y revisiones de todo el hato",
  newEvent: "Nuevo evento",
  herdHistory: "Historial del hato",
  summaryInWithdrawal: "En retiro de leche",
  summaryInWithdrawalHint: "Animales con leche no vendible",
  summaryThisMonth: "Eventos este mes",
  summaryTreatmentsThisMonth_one: "{{count}} tratamiento",
  summaryTreatmentsThisMonth_other: "{{count}} tratamientos",
  summaryUpcomingDoses: "Próximas dosis",
  summaryUpcomingDosesHint: "En los próximos 30 días",
  searchPlaceholder: "Buscar por arete, nombre, producto...",
  allTypes: "Todos los tipos",
  allAnimals: "Todos los animales",
  onlyInWithdrawal: "Solo animales en retiro hoy",
  period: "Período",
  last30Days: "Últimos 30 días",
  last90Days: "Últimos 90 días",
  lastYear: "Último año",
  allHistory: "Todo el historial",
  detail: "Detalle",
  withdrawalUntilShort: "Retiro hasta {{date}}",
  editRecordAria: "Editar registro de salud",
  noEventsForFilters: "No hay eventos con estos filtros",
  loadError: "No se pudo cargar el historial de salud",
  stepAnimal: "1. Animal",
  stepType: "2. Tipo de evento",
  bulkEvent: "Por lote",
  tabHistory: "Historial",
  bulkEventLong: "Registro sanitario por lote o varios animales",

  // Registro masivo
  bulk: {
    title: "Registro sanitario masivo",
    fromProtocol: "Protocolo: {{name}}",
    stepTarget: "1. A quién",
    stepEvent: "2. Evento",
    byLot: "Un lote",
    byAnimals: "Varios animales",
    lot: "Lote",
    selectLot: "Selecciona el lote",
    lotCount_one: "{{count}} animal activo en el lote",
    lotCount_other: "{{count}} animales activos en el lote",
    searchAnimals: "Buscar por arete o nombre",
    selectAll: "Todos",
    unselectAll: "Ninguno",
    targetRequired: "Elige el lote o al menos un animal",
    productRequired: "Escribe el producto",
    durationDays: "Duración (días)",
    withdrawalDays: "Días de retiro de leche",
    costEach: "Costo por animal",
    submit_one: "Registrar a {{count}} animal",
    submit_other: "Registrar a {{count}} animales",
    saved_one: "Evento registrado a {{count}} animal",
    saved_other: "Evento registrado a {{count}} animales",
    saveError: "No se pudo registrar el evento",
    invalidAnimals: "No se pudo registrar a: {{list}}",
    invalid: {
      not_found: "no existe",
      inactive: "dado de baja",
    },
  },
};
