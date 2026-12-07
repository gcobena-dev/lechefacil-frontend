import { Capacitor } from "@capacitor/core";
import { Filesystem, Directory } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { apiRequest, type ApiFetchOptions } from "./client";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function base64ToBlob(base64: string, mime: string): Blob {
  const bytes = atob(base64);
  const arr = new Uint8Array(bytes.length);
  for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.split(",")[1] : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/**
 * On the phone (Capacitor) there is no "Downloads": the file is written to the
 * app's storage and opened, or offered through the share sheet so the farmer
 * can send it by WhatsApp or open it in Excel.
 */
async function saveNative(base64: string, fileName: string): Promise<void> {
  const directory = Capacitor.getPlatform() === "android" ? Directory.Data : Directory.Documents;
  await Filesystem.writeFile({ path: fileName, data: base64, directory });
  const { uri } = await Filesystem.getUri({ path: fileName, directory });
  const fileUrl = Capacitor.convertFileSrc(uri);
  const opened = window.open?.(fileUrl, "_blank");
  if (opened) return;
  try {
    await Share.share({ title: fileName, files: [uri] } as Parameters<typeof Share.share>[0]);
  } catch (e) {
    console.warn("Share failed after open attempt", e);
    const a = document.createElement("a");
    a.href = fileUrl;
    a.target = "_blank";
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
}

function saveWeb(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Some browsers start the download asynchronously
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Saves a file given as base64 (the PDF reports come this way). */
export async function saveBase64File(base64: string, fileName: string, mime: string): Promise<void> {
  const clean = base64.includes(",") ? base64.split(",")[1] : base64;
  if (Capacitor.isNativePlatform()) return saveNative(clean, fileName);
  saveWeb(base64ToBlob(clean, mime), fileName);
}

/** Saves a Blob: browser download on the web, open/share on the phone. */
export async function saveBlobFile(blob: Blob, fileName: string): Promise<void> {
  if (Capacitor.isNativePlatform()) return saveNative(await blobToBase64(blob), fileName);
  saveWeb(blob, fileName);
}

/** `attachment; filename="hoy_2026-12-06.xlsx"` → `hoy_2026-12-06.xlsx`. */
export function fileNameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      // fall through to the plain filename
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  return plain ? plain[1].trim() : fallback;
}

/**
 * Asks the API for an Excel file (`format=xlsx`) and saves it under the name
 * the server chose. Returns that name, for the success message.
 */
export async function downloadXlsx(
  path: string,
  options: Pick<ApiFetchOptions, "method" | "query" | "body"> & { fallbackName?: string } = {}
): Promise<string> {
  const { fallbackName = "export.xlsx", ...rest } = options;
  const res = await apiRequest(path, {
    ...rest,
    withAuth: true,
    withTenant: true,
    timeoutMs: 120_000,
  });
  const blob = await res.blob();
  const fileName = fileNameFromDisposition(res.headers.get("Content-Disposition"), fallbackName);
  await saveBlobFile(blob.type ? blob : new Blob([blob], { type: XLSX_MIME }), fileName);
  return fileName;
}
