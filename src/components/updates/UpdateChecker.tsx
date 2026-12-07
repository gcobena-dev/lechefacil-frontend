import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  updateService,
  type NativeUpdateRequired,
  type UpdateCheckResult,
} from '@/services/updateService';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Capacitor } from '@capacitor/core';
import { UpdateLoadingOverlay } from './UpdateLoadingOverlay';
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
  const [isUpdating, setIsUpdating] = useState(false);
  const [updateMessage, setUpdateMessage] = useState('');
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [installedVersion, setInstalledVersion] = useState('');
  // El shell instalado no puede correr el bundle publicado: hay que instalar un
  // APK, no descargar nada. No se puede descartar con un "después" porque la
  // app se queda con funciones muertas hasta que se instale.
  const [nativeUpdate, setNativeUpdate] = useState<NativeUpdateRequired | null>(null);
  // Cuándo se consultó por última vez, para no repetir en cada resume.
  const lastCheckRef = useRef(Date.now());
  // Actualización OTA disponible, a la espera de que el usuario acepte.
  const [pendingUpdate, setPendingUpdate] = useState<UpdateCheckResult['update']>(null);

  const installUpdate = async (update: NonNullable<UpdateCheckResult['update']>) => {
    console.log('🔄 User accepted update');

    // Block UI with overlay
    setIsUpdating(true);
    setUpdateMessage(t('updates.downloading'));

    try {
      // Download and apply update
      const success = await updateService.downloadAndInstall(update);

      if (success) {
        setUpdateMessage(t('updates.updateSuccess'));
        // App should reload automatically, but just in case:
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        setIsUpdating(false);
        toast.error(t('updates.updateError'));
      }
    } catch (error) {
      console.error('❌ Update failed:', error);
      setIsUpdating(false);
      toast.error(t('updates.updateError'), { description: String(error) });
    }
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

          // Show success dialog after a short delay
          setTimeout(() => {
            setInstalledVersion(version);
            setShowSuccessDialog(true);
          }, 1000);
        }
      } catch (error) {
        console.error('Failed to check current bundle:', error);
      }
    };

    // Check for just-updated state first
    checkIfJustUpdated();

    const checkForUpdates = async () => {
      try {
        console.log('🔍 Checking for updates...');
        const { update, nativeUpdate: native } = await updateService.checkForUpdates();

        if (native) {
          console.warn(
            `📵 APK ${native.installedBuild ?? 'desconocido'} es anterior al mínimo ` +
              `${native.minNativeBuild}: se requiere instalar desde la tienda.`
          );
          setNativeUpdate(native);
          return;
        }

        if (update) {
          console.log('📦 Update available:', update.version);

          // Ask first (ConfirmDialog below); the download starts on accept.
          setPendingUpdate(update);
        } else {
          console.log('✅ Already on latest version');
        }
      } catch (error) {
        console.error('❌ Error checking for updates:', error);
        // Silently fail - don't bother the user if update check fails
      }
    };

    // Check on mount with slight delay to ensure app is ready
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

  // Render overlay when updating and success dialog
  return (
    <>
      {isUpdating && <UpdateLoadingOverlay message={updateMessage} />}

      <ConfirmDialog
        open={!!pendingUpdate}
        onOpenChange={(open) => {
          if (!open) {
            if (pendingUpdate) console.log('⏭️  User declined update');
            setPendingUpdate(null);
          }
        }}
        destructive={false}
        title={t('updates.newVersionAvailable')}
        description={
          pendingUpdate
            ? t('updates.updateAvailableDescription', {
                version: pendingUpdate.version,
                changelog: pendingUpdate.changelog || '',
              })
            : undefined
        }
        confirmLabel={t('updates.updateNow')}
        cancelLabel={t('updates.updateLater')}
        onConfirm={() => {
          const update = pendingUpdate;
          setPendingUpdate(null);
          if (update) void installUpdate(update);
        }}
      />

      {/* Sin botón de cierre ni onOpenChange: mientras el APK sea viejo el
          bundle no se puede instalar, así que ofrecer "más tarde" sólo deja al
          usuario con una app a medias sin saberlo. */}
      <AlertDialog open={!!nativeUpdate}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('updates.nativeUpdateTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('updates.nativeUpdateMessage', {
                version: nativeUpdate?.version ?? '',
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {nativeUpdate?.apkUrl && (
              <AlertDialogAction
                onClick={() => {
                  // Abre en el navegador del sistema: la descarga de un APK
                  // dentro del WebView no dispara el instalador.
                  window.open(nativeUpdate.apkUrl as string, '_blank');
                }}
              >
                {t('updates.nativeUpdateAction')}
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('updates.updateInstalledTitle')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('updates.updateInstalledSuccess', { version: installedVersion })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowSuccessDialog(false)}>
              {t('common.ok')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
