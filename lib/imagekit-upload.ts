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

  const form = new FormData();
  form.append("file", file, fileName || "upload");
  form.append("fileName", (fileName || "upload").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120));
  form.append("folder", folder);

  const response = await fetch("/api/imagekit-upload", {
    method: "POST",
    credentials: "same-origin",
    body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result?.ok !== true || typeof result.url !== "string" || !result.url.startsWith("https://")) {
    throw new Error(result?.error || "Upload ke ImageKit gagal.");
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
