import { NextResponse } from "next/server";
import { getTidb } from "@/lib/tidb-backup";

export const runtime = "edge";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = getTidb();
    const result = await db.execute("SELECT 1 AS ok");
    const connected = Boolean(result.rows?.length);
    let snapshot: { updated_at?: unknown } | null = null;
    if (connected) {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS fast_absensi_state_backup (
          id VARCHAR(64) NOT NULL PRIMARY KEY,
          state_json LONGTEXT NOT NULL,
          updated_at BIGINT NOT NULL,
          source VARCHAR(24) NOT NULL DEFAULT 'turso'
        )
      `);
      const backup = await db.execute(
        "SELECT updated_at FROM fast_absensi_state_backup WHERE id = ? LIMIT 1",
        ["default"]
      );
      snapshot = (backup.rows?.[0] as { updated_at?: unknown } | undefined) || null;
    }
    return NextResponse.json({
      ok: connected,
      tidbConnected: connected,
      backupSnapshotAvailable: Boolean(snapshot),
      backupUpdatedAt: snapshot ? Number(snapshot.updated_at || 0) : 0,
    }, { status: connected ? 200 : 503, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({
      ok: false,
      tidbConnected: false,
      reason: error instanceof Error ? error.message : "TiDB connection failed",
    }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
