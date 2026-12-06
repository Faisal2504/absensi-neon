export async function ensureAppStateSchema(db: any) {
  await db.execute(
    `CREATE TABLE IF NOT EXISTS app_state (
      id TEXT PRIMARY KEY NOT NULL,
      data TEXT NOT NULL DEFAULT '{}',
      updated_at INTEGER NOT NULL DEFAULT 0
    )`
  );

  const cols = await db.execute("PRAGMA table_info(app_state)");
  const rows: any[] = Array.isArray(cols?.rows) ? cols.rows : [];
  const names = new Set(
    rows.map((r: any) => String(r?.name ?? r?.[1] ?? "").toLowerCase())
  );

  if (!names.has("data")) {
    let renamed = false;
    for (const alt of ["payload", "json", "state", "value", "content", "body"]) {
      if (names.has(alt)) {
        await db.execute(`ALTER TABLE app_state RENAME COLUMN ${alt} TO data`);
        names.add("data");
        renamed = true;
        break;
      }
    }
    if (!renamed) {
      await db.execute(
        "ALTER TABLE app_state ADD COLUMN data TEXT NOT NULL DEFAULT '{}'"
      );
      names.add("data");
    }
  }

  if (!names.has("updated_at")) {
    await db.execute(
      "ALTER TABLE app_state ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0"
    );
  }
}
