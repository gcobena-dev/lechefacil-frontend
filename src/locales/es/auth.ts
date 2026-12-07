export default {
  // Login
  loginTitle: "LecheFácil",
  loginDescription: "Sistema de Gestión de Producción Lechera",
  loginButton: "Iniciar Sesión",
  loginInProgress: "Iniciando sesión...",
  emailLabel: "Correo electrónico",
  emailPlaceholder: "admin@finca.com",
  passwordLabel: "Contraseña",
  showPassword: "Mostrar contraseña",
  hidePassword: "Ocultar contraseña",
  passwordPlaceholder: "••••••••",
  loginInstructions: "Ingresa tu correo y contraseña",
  noAccount: "¿No tienes cuenta? Crear una",
  forgotPassword: "¿Olvidaste tu contraseña?",

  // Names
  firstName: "Nombre",
  lastName: "Apellido",
  firstNamePlaceholder: "Tu nombre",
  lastNamePlaceholder: "Tu apellido",

  // Register/SignIn
  registerTitle: "Crear Cuenta",
  registerDescription: "Ingresa tus datos para registrarte",
  registerButton: "Crear Cuenta",
  confirmPasswordLabel: "Confirmar Contraseña",
  passwordMismatch: "Las contraseñas no coinciden",
  accountCreated: "Cuenta creada",
  accountCreatedDescription: "Tu cuenta ha sido creada. Puedes iniciar sesión.",
  accountCreationError: "No se pudo crear la cuenta.",
  hasAccount: "¿Ya tienes cuenta? Inicia sesión",

  // Change Password
  changePasswordTitle: "Cambiar contraseña",
  currentPasswordLabel: "Contraseña actual",
  newPasswordLabel: "Nueva contraseña",
  confirmNewPasswordLabel: "Confirmar nueva contraseña",
  updatePasswordButton: "Actualizar contraseña",
  passwordUpdated: "Contraseña actualizada",
  passwordUpdatedDescription: "Se cambió la contraseña correctamente",
  passwordUpdateError: "No se pudo cambiar la contraseña",
  // Forgot/Reset Password
  forgotPasswordTitle: "Recuperar contraseña",
  forgotPasswordDescription:
    "Ingresa tu correo y te enviaremos un enlace para restablecer la contraseña.",
  sendResetLink: "Enviar enlace",
  resetRequestedDescription:
    "Si el correo existe, te enviamos instrucciones para restablecer tu contraseña.",
  backToLogin: "Volver a iniciar sesión",
  resetPasswordTitle: "Crear nueva contraseña",
  resetPasswordDescription: "Ingresa tu nueva contraseña para continuar.",
  resetPasswordButton: "Restablecer contraseña",
  sending: "Enviando...",
  saving: "Guardando...",

  // Set Password (for invitations)
  setPasswordTitle: "Establece tu Contraseña",
  setPasswordDescription: "Crea una contraseña segura para tu cuenta",
  setPasswordButton: "Establecer Contraseña",
  passwordSetSuccess: "Contraseña establecida correctamente",
  passwordSetSuccessTitle: "¡Contraseña Establecida!",
  passwordSetError: "Error al establecer contraseña",
  confirmPasswordPlaceholder: "Confirma tu contraseña",
  passwordRequirements: "La contraseña debe tener al menos 8 caracteres.",
  passwordTooShort: "La contraseña debe tener al menos 8 caracteres",
  invalidTokenMessage: "Token inválido o faltante",
  redirectingToLogin: "Redirigiendo al inicio de sesión...",
  goToLogin: "Ir al Inicio de Sesión",

  // Errors
  loginError: "Error al iniciar sesión. Verifica tus credenciales.",
  biometricLoginError:
    "Error al iniciar sesión con biometría. Intenta nuevamente.",
  configError: "Configura VITE_API_URL en .env para conectar al backend",

  // Biometric
  biometricLoginWith: "Iniciar sesión con",
  biometricContinueWithEmail: "O continúa con email",
  biometricDisable: "Desactivar inicio de sesión biométrico",
  biometricEnableTitle: "Habilitar autenticación biométrica",
  biometricEnablePrompt: "¿Deseas habilitar el inicio de sesión con",
  biometricVerifyReason: "Inicia sesión con tu huella dactilar",
  biometricVerifyTitle: "Autenticación biométrica",
  biometricVerifySubtitle: "Coloca tu dedo en el sensor",
  biometricVerifyDescription: "Usa tu huella para acceder a LecheFácil",
  biometricVerifyCancel: "Cancelar",

  // Farm Selection
  selectFarmDescription: "Selecciona la finca con la que deseas trabajar",
  selectButton: "Seleccionar",
  role: "Rol",
  location: "Ubicación",

  // Roles
  admin: "Administrador",
  vet: "Veterinario",
  worker: "Trabajador",

  // SelectFarm
  selectFarmTitle: "Selecciona una Finca",
  selectFarmSubtitle:
    "Tienes acceso a múltiples fincas. Selecciona la que deseas gestionar.",
  farmLocationPlaceholder: "Ubicación por definir",
  animals: "Animales",
  lastAccess: "Último acceso",
  accessing: "Accediendo...",
  select: "Seleccionar",
  inactive: "Inactiva",
  temporarilyInactive: "Esta finca está temporalmente inactiva",
  logout: "Cerrar sesión",

  // RequestAccess
  requestAccessTitle: "Solicitar Acceso",
  requestAccessDescription:
    "No tienes acceso a ninguna finca. Completa el formulario para solicitar acceso.",
  fullName: "Nombre completo",
  fullNamePlaceholder: "Tu nombre completo",
  phoneNumber: "Número de teléfono",
  phoneNumberPlaceholder: "+1 234 567 8900",
  farmName: "Nombre de la finca",
  farmNamePlaceholder: "Finca San José",
  farmLocation: "Ubicación de la finca",
  farmLocationRequestPlaceholder: "Ciudad, Estado",
  requestedRole: "Rol solicitado",
  requestedRolePlaceholder: "Selecciona el rol que solicitas",
  additionalMessage: "Mensaje adicional (opcional)",
  additionalMessagePlaceholder:
    "Explica por qué necesitas acceso o cualquier información adicional...",
  sendRequest: "Enviar solicitud",
  requestSent: "Solicitud enviada",
  requestSentDescription:
    "Tu solicitud de acceso ha sido enviada. Te contactaremos pronto.",
  requestError: "No se pudo enviar tu solicitud",
  requestErrorPendingExists: "Ya tienes una solicitud pendiente con este correo. Espera la respuesta o contacta al administrador.",
  alreadyHaveAccount: "¿Ya tienes una cuenta?",
  signIn: "Iniciar sesión",

  // Session
  sessionExpired: "Tu sesión expiró",
  sessionExpiredDescription: "Vuelve a iniciar sesión para continuar.",

  // NoAccess
  accessRestricted: "Acceso restringido",
  noPermissions: "No tienes permisos para ver esta página.",
  goToHome: "Ir al inicio",
  login: "Iniciar sesión",
};
