import { NextRequest, NextResponse } from "next/server";
import { getRequestContext } from "@cloudflare/next-on-pages";
import { AuthEnv, getSessionFromRequest } from "@/lib/auth-session";
import { purgePhotoEverywhereInTurso } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

async function isAdmin(req: NextRequest) {
  const env = getRequestContext().env as unknown as AuthEnv;
  const secret = env.AUTH_SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) return false;
  const session = await getSessionFromRequest(req, secret);
  return session?.role === "admin";
}

async function deleteFromImageKitPermanent(options: {
  fileId?: string;
  photoUrl?: string;
  searchHints?: string[];
}) {
  const privateKey = (process.env.IMAGEKIT_PRIVATE_KEY || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  if (!privateKey) return { deletedCount: 0, skipped: true };

  const authHeader = `Basic ${btoa(`${privateKey}:`)}`;
  const idsToDelete = new Set();
  if (options.fileId && options.fileId.trim()) {
    idsToDelete.add(options.fileId.trim());
  }

  const namesToSearch = new Set();
  if (options.photoUrl && options.photoUrl.startsWith("http")) {
    try {
      const u = new URL(options.photoUrl);
      const base = u.pathname.split("/").pop() || "";
      if (base) namesToSearch.add(base);
    } catch (_) {}
  }
  for (const hint of options.searchHints || []) {
    if (hint && hint.trim()) namesToSearch.add(hint.trim());
  }

  for (const name of Array.from(namesToSearch)) {
    try {
      const cleanName = String(name).replace(/"/g, "");
      const q = encodeURIComponent(`name = "${cleanName}"`);
      const searchRes = await fetch(`https://api.imagekit.io/v1/files?searchQuery=${q}&limit=20`, {
        headers: { Authorization: authHeader },
      });
      if (searchRes.ok) {
        const list: any[] = await searchRes.json().catch(() => []);
        for (const f of Array.isArray(list) ? list : []) {
          if (f?.fileId) idsToDelete.add(String(f.fileId));
        }
      }
    } catch (_) {}
  }

  let deletedCount = 0;
  for (const id of Array.from(idsToDelete)) {
    try {
      const delRes = await fetch(`https://api.imagekit.io/v1/files/${encodeURIComponent(String(id))}`, {
        method: "DELETE",
        headers: { Authorization: authHeader },
      });
      if (delRes.ok || delRes.status === 404) {
        deletedCount++;
      }
    } catch (_) {}
  }

  return { deletedCount, skipped: false };
}

export async function POST(req: NextRequest) {
  try {
    if (!await isAdmin(req)) {
      return NextResponse.json(
        { ok: false, error: "Akses Admin diperlukan." },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      );
    }
    const body = await req.json().catch(() => ({}));
    const recordId = String(body?.recordId || body?.id || "").trim();
    const sideValue = String(body?.side || "").trim();
    if (sideValue && !["in", "out", "both", "all"].includes(sideValue)) {
      return NextResponse.json(
        { ok: false, error: "Nilai side tidak valid." },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    const side = sideValue ? sideValue as "in" | "out" | "both" | "all" : undefined;
    const photoUrl = String(body?.photoUrl || body?.url || "").trim();
    const fileId = String(body?.fileId || "").trim();
    const searchHints = Array.isArray(body?.searchHints) ? body.searchHints.map(String) : [];

    const [ikResult, tursoResult] = await Promise.all([
      deleteFromImageKitPermanent({ fileId, photoUrl, searchHints }),
      purgePhotoEverywhereInTurso({ recordId, side, photoUrl }),
    ]);

    return NextResponse.json(
      {
        ok: true,
        purged: true,
        imagekitDeleted: ikResult.deletedCount,
        purgedCount: tursoResult.purgedCount,
      },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || "Gagal menghapus foto secara permanen" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
