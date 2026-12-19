import { NextRequest, NextResponse } from "next/server";
import { getRequestSession, isSameOriginRequest } from "@/lib/request-auth";
import { readUnifiedState, writeUnifiedState } from "@/lib/turso-unified";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const NO_CACHE = { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" };

export async function GET(req: NextRequest) {
  const { session } = await getRequestSession(req);
  if (!session) {
    return NextResponse.json({ ok: false, error: "Sesi login diperlukan." }, { status: 401, headers: NO_CACHE });
  }
  const res = await readUnifiedState();
  const st = res.state || {};
  const boards = Array.isArray(st.departureBoards) ? st.departureBoards : [];
  return NextResponse.json(
    {
      ok: true,
      rev: res.rev,
      departureBoards:
        session.role === "admin"
          ? boards
          : boards.filter((b: any) => String(b?.empId || "") === session.empId),
      updatedAt: res.updatedAt,
    },
    { headers: NO_CACHE }
  );
}

export async function POST(req: NextRequest) {
  const { session } = await getRequestSession(req);
  if (session?.role !== "admin") {
    return NextResponse.json({ ok: false, error: "Akses Admin diperlukan." }, { status: 401, headers: NO_CACHE });
  }
  if (!isSameOriginRequest(req)) {
    return NextResponse.json({ ok: false, error: "Permintaan lintas situs ditolak." }, { status: 403, headers: NO_CACHE });
  }
  const body = await req.json().catch(() => ({}));
  const patch: Record<string, any> = {};
  if (body?.departureBoards !== undefined) {
    patch.departureBoards = body.departureBoards;
    patch.departureBoardsUpdatedAt = Date.now();
  }
  if (body?.schedules !== undefined) patch.schedules = body.schedules;
  if (body?.shifts !== undefined) patch.shifts = body.shifts;

  const res = await writeUnifiedState({ state: patch, role: "admin" });
  return NextResponse.json({ ok: true, rev: res.rev, updatedAt: res.updatedAt }, { headers: NO_CACHE });
}
