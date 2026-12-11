import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import { purgePhotoEverywhereInTurso } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

async function deleteFromImageKitPermanent(options: {
  fileId?: string;
  photoUrl?: string;
}, configuredPrivateKey: string) {
  const privateKey = configuredPrivateKey.trim().replace(/^["']|["']$/g, "");
  if (!privateKey) return { deletedCount: 0, skipped: true };
  if (!options.fileId && !(options.photoUrl || "").startsWith("http")) {
    return { deletedCount: 0, skipped: true };
  }

  const authHeader = `Basic ${btoa(`${privateKey}:`)}`;
  const idsToDelete = new Set<string>();
  if (options.fileId && options.fileId.trim()) {
    idsToDelete.add(options.fileId.trim());
  }

  if (options.photoUrl && options.photoUrl.startsWith("http")) {
    try {
      const targetUrl = new URL(options.photoUrl);
      if (targetUrl.hostname !== "ik.imagekit.io") {
        return { deletedCount: 0, skipped: true };
      }
      const name = targetUrl.pathname.split("/").pop() || "";
      if (name) {
        const q = encodeURIComponent(`name = "${name.replace(/"/g, "")}"`);
        const searchRes = await fetch(`https://api.imagekit.io/v1/files?searchQuery=${q}&limit=20`, {
          headers: { Authorization: authHeader },
        });
        if (!searchRes.ok) {
          throw new Error(`ImageKit pencarian file gagal (HTTP ${searchRes.status}).`);
        }
        const files: any[] = await searchRes.json();
        for (const file of Array.isArray(files) ? files : []) {
          if (file?.url === options.photoUrl && file?.fileId) idsToDelete.add(String(file.fileId));
        }
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("ImageKit")) throw error;
      throw new Error("URL foto ImageKit tidak valid.");
    }
  }

  let deletedCount = 0;
  for (const id of idsToDelete) {
    const delRes = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: authHeader },
    });
    if (!delRes.ok && delRes.status !== 404) {
      throw new Error(`ImageKit gagal menghapus file (HTTP ${delRes.status}).`);
    }
    deletedCount++;
  }
  return { deletedCount, skipped: false };
}

export async function POST(req: NextRequest) {
  try {
    const { session, env } = await getRequestSession(req);
    if (session?.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (!isSameOriginRequest(req)) {
      return NextResponse.json(
        { ok: false, error: "Permintaan lintas situs ditolak." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    const body = await req.json().catch(() => ({}));
    const rawPhotos = Array.isArray(body?.photos) ? body.photos : [body];
    if (rawPhotos.length > 50 || rawPhotos.length === 0) {
      return NextResponse.json({ ok: false, error: "Permintaan harus berisi 1 sampai 50 foto." }, { status: 400 });
    }
    const photos = rawPhotos.map((photo: any) => ({
      recordId: String(photo?.recordId || photo?.id || "").trim(),
      side: String(photo?.side || "").trim(),
      photoUrl: String(photo?.photoUrl || photo?.url || "").trim(),
      fileId: String(photo?.fileId || "").trim(),
    }));
    if (photos.some((photo: any) => photo.side && !["in", "out", "izin", "both", "all"].includes(photo.side))) {
      return NextResponse.json({ ok: false, error: "Nilai side tidak valid." }, { status: 400 });
    }
    if (photos.some((photo: any) => photo.fileId && !/^[a-zA-Z0-9_-]{1,200}$/.test(photo.fileId))) {
      return NextResponse.json({ ok: false, error: "ID file ImageKit tidak valid." }, { status: 400 });
    }
    if (photos.some((photo: any) =>
      (!photo.recordId && !photo.photoUrl && !photo.fileId) || photo.photoUrl.length > 500_000
    )) {
      return NextResponse.json({ ok: false, error: "Identitas foto tidak valid." }, { status: 400 });
    }

    const imagekitResults = await Promise.all(
      photos.map((photo: any) => deleteFromImageKitPermanent({
        fileId: photo.fileId,
        photoUrl: photo.photoUrl,
      }, env.IMAGEKIT_PRIVATE_KEY || "")),
    );
    const tursoResult = await purgePhotoEverywhereInTurso({ photos });
    const imagekitSkipped = imagekitResults.some((result) => result.skipped);

    return NextResponse.json(
      {
        ok: true,
        purged: true,
        imagekitDeleted: imagekitResults.reduce((count, result) => count + result.deletedCount, 0),
        imagekitSkipped,
        purgedCount: tursoResult.purgedCount,
        warning: imagekitSkipped ? "Sebagian media tidak dapat diverifikasi/dihapus di ImageKit; periksa konfigurasi dan file ID." : undefined,
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } },
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal menghapus foto secara permanen." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
