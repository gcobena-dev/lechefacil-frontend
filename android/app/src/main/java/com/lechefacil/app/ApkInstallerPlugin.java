package com.lechefacil.app;

import android.content.Intent;
import android.net.Uri;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Baja el APK nuevo dentro de la app y abre el instalador del sistema.
 *
 * Android no deja instalar un APK sin que la persona toque "Instalar" (sólo la
 * tienda o un teléfono administrado pueden), pero sí se puede ahorrar el paso
 * por el navegador y la carpeta de descargas: `download` lo baja en segundo
 * plano y `install` abre directamente la pantalla de instalación.
 */
@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {

    private File apkDir() {
        File dir = new File(getContext().getCacheDir(), "apk");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        return dir;
    }

    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url");
        final String version = call.getString("version", "latest");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Se necesita una URL https del APK");
            return;
        }
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                File dir = apkDir();
                String safe = version.replaceAll("[^0-9A-Za-z._-]", "_");
                File out = new File(dir, "lechefacil-" + safe + ".apk");
                if (!(out.exists() && out.length() > 0)) {
                    // Sólo se guarda el APK de la versión que toca: los anteriores sobran
                    File[] old = dir.listFiles();
                    if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
                        f.delete();
                    File tmp = new File(dir, out.getName() + ".part");
                    conn = (HttpURLConnection) new URL(url).openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    int code = conn.getResponseCode();
                    if (code != HttpURLConnection.HTTP_OK) throw new IOException("HTTP " + code);
                    long total = conn.getContentLengthLong();
                    long done = 0;
                    int lastPct = -1;
                    try (InputStream in = conn.getInputStream(); OutputStream os = new FileOutputStream(tmp)) {
                        byte[] buf = new byte[64 * 1024];
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            os.write(buf, 0, n);
                            done += n;
                            if (total > 0) {
                                int pct = (int) (done * 100 / total);
                                if (pct != lastPct) {
                                    lastPct = pct;
                                    JSObject ev = new JSObject();
                                    ev.put("percent", pct);
                                    notifyListeners("progress", ev);
                                }
                            }
                        }
                    }
                    if (total > 0 && tmp.length() != total) throw new IOException("Descarga incompleta");
                    if (!tmp.renameTo(out)) throw new IOException("No se pudo guardar el APK");
                }
                JSObject res = new JSObject();
                res.put("path", out.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject("No se pudo descargar el APK: " + e.getMessage(), e);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        String path = call.getString("path");
        try {
            File f = path == null ? null : new File(path).getCanonicalFile();
            // Sólo se instala lo que bajó `download`, nunca una ruta cualquiera
            if (f == null || !f.exists() || !f.getPath().startsWith(apkDir().getCanonicalPath() + File.separator)) {
                call.reject("APK no encontrado");
                return;
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo abrir el instalador: " + e.getMessage(), e);
        }
    }
}
