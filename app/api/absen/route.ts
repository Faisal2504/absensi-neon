import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const GSHEET_WEBAPP_URL =
  process.env.GSHEET_WEBAPP_URL ||
  process.env.NEXT_PUBLIC_GSHEET_WEBAPP_URL ||
  "";

export async function GET() {
  if (!GSHEET_WEBAPP_URL) {
    return NextResponse.json(
      {
        ok: false,
        provider: "local-fallback",
        error: "GSHEET_WEBAPP_URL belum diisi di Vercel.",
      },
      { status: 200 }
    );
  }

  try {
    const res = await fetch(`${GSHEET_WEBAPP_URL}?t=${Date.now()}`, {
      cache: "no-store",
      redirect: "follow",
    });
    const data = await res.json();
    return NextResponse.json({
      ...data,
      provider: "google-sheets-backup",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Gagal terhubung ke backup Google Sheets";
    return NextResponse.json(
      { ok: false, provider: "local-fallback", error: message },
      { status: 200 }
    );
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  if (!GSHEET_WEBAPP_URL) {
    return NextResponse.json(
      {
        ok: true,
        queuedLocally: true,
        provider: "local-fallback",
        message: "Disimpan lokal (GSHEET_WEBAPP_URL belum diatur).",
      },
      { status: 200 }
    );
  }

  try {
    const res = await fetch(GSHEET_WEBAPP_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      redirect: "follow",
    });
    const data = await res.json();
    return NextResponse.json({
      ...data,
      provider: "google-sheets-backup",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Gagal kirim ke backup Google Sheets";
    return NextResponse.json(
      { ok: false, queuedLocally: true, error: message },
      { status: 200 }
    );
  }
}
