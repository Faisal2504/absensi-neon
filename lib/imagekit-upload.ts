export type ImageKitUploadFolder = "attendance" | "permission" | "branding" | "employee-profiles";

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf",
]);

async function uploadBlob(file: Blob, fileName: string, folder: ImageKitUploadFolder): Promise<string> {
  if (!file || file.size <= 0) throw new Error("File kosong atau tidak valid.");
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Ukuran file maksimal 20 MB.");
  const type = file.type || "application/octet-stream";
  if (!ALLOWED_TYPES.has(type)) throw new Error("Format file harus JPG, PNG, WEBP, GIF, atau PDF.");

  const authResponse = await fetch("/api/imagekit-auth", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });
  const auth = await authResponse.json().catch(() => ({}));
  if (!authResponse.ok || !auth?.token || !auth?.signature || !auth?.publicKey) {
    throw new Error(auth?.error || "Otorisasi upload ImageKit gagal.");
  }

  const form = new FormData();
  form.append("file", file, fileName || "upload");
  form.append("fileName", (fileName || "upload").replace(/[\\/\\\\]/g, "_").slice(0, 120));
  form.append("folder", `/fast-absensi-pro/${folder}`);
  form.append("useUniqueFileName", "true");
  form.append("token", auth.token);
  form.append("expire", String(auth.expire));
  form.append("signature", auth.signature);
  form.append("publicKey", auth.publicKey);

  const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
    method: "POST",
    body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.url !== "string" || !result.url.startsWith("https://")) {
    throw new Error(result?.message || "Upload ke ImageKit gagal.");
  }
  return result.url;
}

export function uploadImageKitFile(file: File, folder: ImageKitUploadFolder): Promise<string> {
  return uploadBlob(file, file.name || "upload", folder);
}

export async function uploadImageKitDataUrl(dataUrl: string, fileName: string, folder: ImageKitUploadFolder): Promise<string> {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return uploadBlob(blob, fileName, folder);
}
