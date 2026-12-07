import { useState, useEffect } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { PasswordInput } from "@/components/common/PasswordInput";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Fingerprint, AlertCircle } from "lucide-react";
import { useTranslation } from "@/hooks/useTranslation";
import { useMutation } from "@tanstack/react-query";
import { login as apiLogin } from "@/services/auth";
import { setToken, setMustChangePassword, setTenantId } from "@/services/config";
import { biometricService } from "@/services/biometricService";
import { BiometryType } from "@capgo/capacitor-native-biometric";
import { VersionLabel } from "@/components/updates/VersionLabel";
import { Capacitor, registerPlugin } from "@capacitor/core";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometryType, setBiometryType] = useState<BiometryType>();
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false);
  const [blockRedirect, setBlockRedirect] = useState(false);
  const [errorDialog, setErrorDialog] = useState<{ open: boolean; message: string }>({ open: false, message: "" });
  const [biometricPromptDialog, setBiometricPromptDialog] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const navigate = useNavigate();
  const { t } = useTranslation();

  const SERVER_ID = 'com.lechefacil.app';
  // Register App plugin on native only
  const App = Capacitor.isNativePlatform() ? registerPlugin<any>('App') : null;

  // Simple check: token presence
  const isAuthenticated = Boolean(localStorage.getItem('lf_token'));

  // ✅ IMPORTANTE: Todos los hooks ANTES del return temprano
  const { mutateAsync: doLogin } = useMutation({
    mutationFn: (vars: { email: string; password: string }) =>
      apiLogin({ email: vars.email, password: vars.password }),
  });

  useEffect(() => {
    checkBiometric();

    // When app resumes from background, re-check biometric availability/credentials
    if (App && App.addListener) {
      const sub = App.addListener('resume', () => {
        checkBiometric();
      });
      // Also refresh when tab gains visibility (webview comes to foreground)
      const onVisibility = () => {
        if (document.visibilityState === 'visible') {
          checkBiometric();
        }
      };
      document.addEventListener('visibilitychange', onVisibility);

      return () => {
        try {
          // Capacitor v6 listeners return an object with remove()
          if (sub && typeof sub.remove === 'function') {
            sub.remove();
          }
        } catch (err) {
          // Swallow cleanup errors (best-effort)
          console.debug('Listener cleanup error', err);
        }
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkBiometric = async () => {
    const { isAvailable, biometryType } = await biometricService.isAvailable();
    setBiometricAvailable(isAvailable);
    setBiometryType(biometryType);
    if (isAvailable) {
      const hasCredentials = await biometricService.hasCredentials(SERVER_ID);
      setHasSavedCredentials(hasCredentials);
    }
  };

  // ✅ Redirección controlada: evita race conditions con el popup
  useEffect(() => {
    if (isAuthenticated && !biometricPromptDialog && !pendingNavigation && !blockRedirect) {
      navigate('/dashboard', { replace: true });
    } else if (isAuthenticated && blockRedirect) {
      console.debug('[BIO] Auto-redirect blocked (login flow handling)');
    }
  }, [isAuthenticated, biometricPromptDialog, pendingNavigation, blockRedirect, navigate]);

  const handleBiometricLogin = async () => {
    setLoading(true);
    try {
      const credentials = await biometricService.authenticateAndGetCredentials(SERVER_ID, {
        reason: t("auth.biometricVerifyReason"),
        title: t("auth.biometricVerifyTitle"),
        subtitle: t("auth.biometricVerifySubtitle"),
        description: t("auth.biometricVerifyDescription"),
        negativeButtonText: t("auth.biometricVerifyCancel"),
      });

      if (credentials) {
        // Intentar login con las credenciales recuperadas
        const res = await doLogin({ email: credentials.username, password: credentials.password });
        setToken(res.access_token);
        setMustChangePassword(res.must_change_password);
        const count = res.memberships?.length ?? 0;
        if (count === 0) {
          navigate("/request-access");
        } else if (count === 1) {
          setTenantId(res.memberships[0].tenant_id);
          navigate(res.must_change_password ? "/force-change-password" : "/dashboard");
        } else {
          navigate("/select-farm");
        }
      }
    } catch (err: any) {
      setErrorDialog({ open: true, message: t("auth.biometricLoginError") });
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setBlockRedirect(true);
    try {
      const res = await doLogin({ email, password });
      setToken(res.access_token);
      // store must_change_password flag
      setMustChangePassword(res.must_change_password);

      // Determinar a dónde navegar
      const count = res.memberships?.length ?? 0;
      let targetRoute = "/request-access";

      if (count === 1) {
        setTenantId(res.memberships[0].tenant_id);
        targetRoute = res.must_change_password ? "/force-change-password" : "/dashboard";
      } else if (count > 1) {
        targetRoute = "/select-farm";
      }

      let canPrompt = false;
      try {
        const avail = await biometricService.isAvailable();
        setBiometricAvailable(avail.isAvailable);
        setBiometryType(avail.biometryType);
        const saved = avail.isAvailable
          ? await biometricService.hasCredentials(SERVER_ID)
          : false;
        setHasSavedCredentials(saved);
        // Mostrar solo en dispositivos que lo soporten y no tienen credenciales guardadas
        canPrompt = avail.isAvailable && !saved;
        // state ready for prompt decision
      } catch {
        canPrompt = false;
        console.debug('[BIO] post-login state check failed');
      }

      // Si el login fue exitoso y la biometría está disponible, preguntar ANTES de navegar
      if (canPrompt) {
        setPendingNavigation(targetRoute);
        setBiometricPromptDialog(true);
      } else {
        // Navegar directamente si no hay biometría disponible
        navigate(targetRoute);
        setBlockRedirect(false);
      }
    } catch (err: any) {
      console.error(err);
      const msg = err?.message?.includes("VITE_API_URL")
        ? t("auth.configError")
        : t("auth.loginError");
      setErrorDialog({ open: true, message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleDisableBiometric = async () => {
    await biometricService.deleteCredentials(SERVER_ID);
    setHasSavedCredentials(false);
  };

  const handleBiometricPromptAccept = async () => {
    try {
      // Si la biometría no está disponible (p.ej., no enrolada), no intentamos guardar
      if (biometricAvailable) {
        await biometricService.saveCredentials(SERVER_ID, email, password);
        setHasSavedCredentials(true);
      } else {
        console.debug('[BIO] User accepted but biometric not available → skip saving');
      }
    } catch (bioErr) {
      // No bloquear el login si falla guardar biometría
    } finally {
      setBiometricPromptDialog(false);
      if (pendingNavigation) {
        navigate(pendingNavigation);
        setPendingNavigation(null);
        setBlockRedirect(false);
      }
    }
  };

  const handleBiometricPromptDecline = () => {
    console.debug('[BIO] User declined prompt');
    setBiometricPromptDialog(false);
    if (pendingNavigation) {
      navigate(pendingNavigation);
      setPendingNavigation(null);
      setBlockRedirect(false);
    }
  };

  // Magic link deshabilitado

  return (
    <AuthLayout
      title={t("auth.loginTitle")}
      description={t("auth.loginDescription")}
      media={<img src="/logo.png" alt="" className="h-24 w-auto" />}
      outside={
        <div className="fixed bottom-4 left-4">
          <VersionLabel variant="small" />
        </div>
      }
    >
          {/* Botón de autenticación biométrica cuando hay credenciales guardadas */}
          {biometricAvailable && hasSavedCredentials && (
            <div className="mb-4">
              <Button
                onClick={handleBiometricLogin}
                className="w-full"
                variant="outline"
                size="lg"
                disabled={loading}>
                <Fingerprint className="size-5" />
                {t("auth.biometricLoginWith")} {biometricService.getBiometryTypeName(biometryType!)}
              </Button>
              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-card px-2 text-muted-foreground">
                    {t("auth.biometricContinueWithEmail")}
                  </span>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <Field label={t("auth.emailLabel")} htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.emailPlaceholder")}
                required
              />
            </Field>

            <Field label={t("auth.passwordLabel")} htmlFor="password">
              <PasswordInput
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t("auth.passwordPlaceholder")}
                required
              />
            </Field>

            <Button
              type="submit"
              className="w-full"
              disabled={loading}>
              {loading ? t("auth.loginInProgress") : t("auth.loginButton")}
            </Button>
          </form>

          <div className="mt-6 space-y-3 border-t pt-4">
            {/* Opción para desactivar biométrica */}
            {hasSavedCredentials && (
              <Button
                onClick={handleDisableBiometric}
                variant="ghost"
                className="w-full"
                type="button">
                {t("auth.biometricDisable")}
              </Button>
            )}

            <div className="flex flex-col items-center gap-1 text-center text-sm text-muted-foreground">
              <p className="text-xs">{t("auth.loginInstructions")}</p>
              <Button type="button" variant="link" size="sm" onClick={() => navigate("/forgot-password")}>
                {t("auth.forgotPassword")}
              </Button>
              <Button type="button" variant="link" size="sm" onClick={() => navigate("/signin")}>
                {t("auth.noAccount")}
              </Button>
            </div>
          </div>

      {/* Error Dialog */}
      <Dialog open={errorDialog.open} onOpenChange={(open) => setErrorDialog({ ...errorDialog, open })}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex justify-center mb-4">
              <AlertCircle className="h-12 w-12 text-destructive" />
            </div>
            <DialogTitle className="text-center">{t("common.error")}</DialogTitle>
            <DialogDescription className="text-center">
              {errorDialog.message}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setErrorDialog({ open: false, message: "" })} variant="outline">
              {t("common.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Biometric Prompt Dialog */}
      <Dialog open={biometricPromptDialog} onOpenChange={setBiometricPromptDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex justify-center mb-4">
              <Fingerprint className="h-12 w-12 text-primary" />
            </div>
            <DialogTitle className="text-center">{t("auth.biometricEnableTitle")}</DialogTitle>
            <DialogDescription className="text-center">
              {`${t("auth.biometricEnablePrompt")} ${biometricService.getBiometryTypeName(biometryType!)}?`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleBiometricPromptDecline} variant="outline">
              {t("common.no")}
            </Button>
            <Button onClick={handleBiometricPromptAccept}>
              {t("common.yes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AuthLayout>
  );
}
