import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { updateService, type NativeUpdateRequired } from '@/services/updateService';
import { ApkInstaller, canInstallApkInApp } from '@/services/apkInstaller';
import { toast } from 'sonner';
import { Capacitor } from '@capacitor/core';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

/** Espera mínima entre chequeos al volver a primer plano. */
const RECHECK_THROTTLE_MS = 30 * 60 * 1000;

/** Último bundle OTA por el que ya se mostró "actualización completada". */
const LAST_ANNOUNCED_BUNDLE_KEY = 'lechefacil:lastAnnouncedBundle';

export const UpdateChecker = () => {
  const { t } = useTranslation();
  // El shell instalado no puede correr el bundle publicado: hay que instalar un
  // APK. No se puede descartar con un "después" porque la app se queda con
  // funciones muertas hasta que se instale.
  const [nativeUpdate, setNativeUpdate] = useState<NativeUpdateRequired | null>(null);
  // Ruta del APK ya bajado por la app (APK 0.0.991+): el botón abre el instalador
  // directo. Sin ella, el botón abre el enlace en el navegador.
  const [apkPath, setApkPath] = useState<string | null>(null);
  // Cuándo se consultó por última vez, para no repetir en cada resume.
  const lastCheckRef = useRef(0);
  // Evita bajar dos veces lo mismo si coinciden el chequeo inicial y un resume.
  const busyRef = useRef(false);
  const stagedRef = useRef<string | null>(null);

  const installApk = async () => {
    if (apkPath) {
      try {
        await ApkInstaller.install({ path: apkPath });
        return;
      } catch (error) {
        console.error('[update] No se pudo abrir el instalador', error);
      }
    }
    // Abre en el navegador del sistema: la descarga de un APK dentro del
    // WebView no dispara el instalador.
    if (nativeUpdate?.apkUrl) window.open(nativeUpdate.apkUrl, '_blank');
  };

  useEffect(() => {
    // Only run on native platforms (not web)
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    // Check if we just updated (show success dialog)
    const checkIfJustUpdated = async () => {
      try {
        const { CapacitorUpdater } = await import("@capgo/capacitor-updater");
        const current = await CapacitorUpdater.current();

        // `current.native` es la versión del APK, siempre presente, así que la
        // condición anterior (`!current.native`) nunca se cumplía y el aviso de
        // "actualización completada" no salía nunca. Lo que distingue a un
        // bundle OTA del que viene de fábrica es su id.
        const isOtaBundle =
          !!current.bundle?.id && current.bundle.id !== 'builtin';
        if (isOtaBundle) {
          const version = current.bundle.version || updateService.getCurrentVersion();
          console.log('📱 Running updated version:', version);

          // Correr un bundle OTA no significa que se acabe de instalar: el
          // bundle sigue activo en cada arranque hasta que llega otro APK, y
          // sin esto el aviso salía cada vez que se abría la app. Sólo se
          // anuncia la primera vez que se ve cada bundle.
          const seenKey = `${current.bundle.id}@${version}`;
          try {
            if (localStorage.getItem(LAST_ANNOUNCED_BUNDLE_KEY) === seenKey) return;
            localStorage.setItem(LAST_ANNOUNCED_BUNDLE_KEY, seenKey);
          } catch {
            // Sin storage no hay forma de saber si ya se avisó; mejor callar
            // que repetir el aviso en cada arranque.
            return;
          }

          setTimeout(() => {
            toast.success(t('updates.updateInstalledTitle'), {
              description: t('updates.updateInstalledSuccess', { version }),
            });
          }, 1000);
        }
      } catch (error) {
        console.error('Failed to check current bundle:', error);
      }
    };

    // Check for just-updated state first
    checkIfJustUpdated();

    const checkForUpdates = async () => {
      if (busyRef.current) return;
      busyRef.current = true;
      try {
        const { update, nativeUpdate: native } = await updateService.checkForUpdates();

        if (native) {
          console.warn(
            `📵 APK ${native.installedBuild ?? 'desconocido'} no puede recibir ` +
              `${native.version} por dentro: hay que instalar el APK.`
          );
          if (canInstallApkInApp() && native.apkUrl) {
            // Se baja por debajo y sólo se avisa cuando ya está listo para instalar.
            try {
              const { path } = await ApkInstaller.download({
                url: native.apkUrl,
                version: native.version,
              });
              setApkPath(path);
            } catch (error) {
              console.error('[update] No se pudo bajar el APK; queda el enlace', error);
            }
          }
          setNativeUpdate(native);
          return;
        }

        // Actualización por dentro: se baja sin preguntar y se aplica la
        // próxima vez que la app pase a segundo plano o se abra.
        if (update && stagedRef.current !== update.version) {
          const ok = await updateService.downloadInBackground(update);
          if (ok) {
            stagedRef.current = update.version;
            toast.info(t('updates.updateReady', { version: update.version }));
          }
        }
      } catch (error) {
        // Sin conexión o servidor caído: se reintenta en el próximo chequeo.
        console.error('❌ Error checking for updates:', error);
      } finally {
        busyRef.current = false;
      }
    };

    // Check on mount with slight delay to ensure app is ready
    lastCheckRef.current = Date.now();
    const timer = setTimeout(() => {
      checkForUpdates();
    }, 2000);

    // Y otra vez al volver del segundo plano. En Android el WebView sobrevive,
    // así que este componente no se vuelve a montar: quien no cierra la app del
    // todo —lo normal en el campo— podía pasar días sin enterarse de que había
    // una actualización. El throttle evita consultar en cada vistazo al
    // teléfono.
    const cleanups: Array<() => void> = [() => clearTimeout(timer)];

    if (Capacitor.isNativePlatform()) {
      void import('@capacitor/app')
        .then(({ App }) =>
          App.addListener('appStateChange', ({ isActive }) => {
            if (!isActive) return;
            const now = Date.now();
            if (now - lastCheckRef.current < RECHECK_THROTTLE_MS) return;
            lastCheckRef.current = now;
            void checkForUpdates();
          })
        )
        .then((handle) => cleanups.push(() => void handle.remove()))
        .catch(() => {
          // Sin el plugin nativo no hay evento de resume; el chequeo al
          // arrancar sigue cubriendo el caso.
        });
    }

    return () => cleanups.forEach((fn) => fn());
  }, [t]);

  return (
    /* Sin botón de cierre ni onOpenChange: mientras no se instale el APK la app
       queda a medias, así que no se ofrece "más tarde". */
    <AlertDialog open={!!nativeUpdate}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {apkPath ? t('updates.nativeUpdateReadyTitle') : t('updates.nativeUpdateTitle')}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {apkPath
              ? t('updates.nativeUpdateReadyMessage', { version: nativeUpdate?.version ?? '' })
              : t('updates.nativeUpdateMessage', { version: nativeUpdate?.version ?? '' })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {(apkPath || nativeUpdate?.apkUrl) && (
            <AlertDialogAction
              onClick={(e) => {
                // El diálogo sigue abierto: si se vuelve sin instalar, el botón sigue ahí.
                e.preventDefault();
                void installApk();
              }}
            >
              {apkPath ? t('updates.nativeUpdateInstall') : t('updates.nativeUpdateAction')}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
