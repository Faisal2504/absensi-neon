async function readState(): Promise<{ state: AppState; version: number; updatedAt: string }> {
  await ensureDbInitialized();

  // Cari baris 'main', atau ambil baris pertama yang sudah ada dari tabel lama
  let res = await db.execute({
    sql: "SELECT id, data, version, updated_at FROM absensi_app_state WHERE id = ?",
    args: ["main"],
  });

  if (res.rows.length === 0) {
    res = await db.execute(
      "SELECT id, data, version, updated_at FROM absensi_app_state LIMIT 1"
    );
  }

  if (res.rows.length === 0) {
    const now = new Date().toISOString();
    await db.execute({
      sql: "INSERT INTO absensi_app_state (id, data, version, updated_at) VALUES (?, ?, ?, ?)",
      args: ["main", JSON.stringify(DEFAULT_STATE), 1, now],
    });
    return { state: DEFAULT_STATE, version: 1, updatedAt: now };
  }

  const row = res.rows[0];
  let parsed: Partial<AppState> = {};
  try {
    const rawData = String(row.data || "{}");
    if (rawData && rawData !== "{}") {
      parsed = JSON.parse(rawData);
    }
  } catch {
    parsed = {};
  }

  const mergedState: AppState = {
    ...DEFAULT_STATE,
    ...parsed,
    employees: Array.isArray(parsed.employees) && parsed.employees.length > 0
      ? parsed.employees
      : DEFAULT_STATE.employees,
    records: Array.isArray(parsed.records) ? parsed.records : DEFAULT_STATE.records,
  };

  // Pastikan baris 'main' selalu tersedia untuk sinkronisasi berikutnya
  if (String(row.id) !== "main") {
    const now = new Date().toISOString();
    await db.execute({
      sql: `
        INSERT INTO absensi_app_state (id, data, version, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          data = excluded.data,
          version = excluded.version,
          updated_at = excluded.updated_at
      `,
      args: ["main", JSON.stringify(mergedState), Number(row.version || 1), now],
    });
  }

  return {
    state: mergedState,
    version: Number(row.version || 1),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}
