import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";

/**
 * Plugin nativo propio (android/app/src/main/java/com/lechefacil/app/ApkInstallerPlugin.java):
 * baja el APK dentro de la app y abre el instalador del sistema. Sólo existe en
 * los APK desde 0.0.991; en los anteriores se abre el enlace en el navegador.
 */
interface ApkInstallerPlugin {
  download(options: { url: string; version: string }): Promise<{ path: string }>;
  install(options: { path: string }): Promise<void>;
  addListener(
    event: "progress",
    cb: (ev: { percent: number }) => void
  ): Promise<PluginListenerHandle>;
}

export const ApkInstaller = registerPlugin<ApkInstallerPlugin>("ApkInstaller");

export const canInstallApkInApp = () =>
  Capacitor.getPlatform() === "android" && Capacitor.isPluginAvailable("ApkInstaller");
