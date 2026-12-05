import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@libsql/client/web';

export const runtime = 'edge';
export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
  Pragma: 'no-cache',
  Expires: '0',
};

interface VaultEntry {
  state: Record<string, unknown>;
  version: number;
  updatedAt: number;
  cachedAt: number;
}

let memoryVault: VaultEntry | null = null;
let tableReady = false;
const MICRO_CACHE_TTL_MS = 1200;

function getTursoClient() {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();

  if (!url) {
    throw new Error('TURSO_DATABASE_URL belum diatur di environment variables.');
  }

  return createClient({
    url,
    authToken,
  });
}

async function ensureVaultTable(client: ReturnType<typeof createClient>) {
  if (tableReady) return;
  await client.execute(`
    CREATE TABLE IF NOT EXISTS fast_absensi_vault (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1,
      updated_at INTEGER NOT NULL
    )
  `);
  tableReady = true;
}

async function readVaultFastest(bypassCache = false): Promise<VaultEntry> {
  const now = Date.now();
  if (!bypassCache && memoryVault && now - memoryVault.cachedAt < MICRO_CACHE_TTL_MS) {
    return memoryVault;
  }

  const client = getTursoClient();
  await ensureVaultTable(client);

  const res = await client.execute({
    sql: `SELECT data, version, updated_at FROM fast_absensi_vault WHERE id = ? LIMIT 1`,
    args: ['primary'],
  });

  if (res.rows.length === 0) {
    const emptyEntry: VaultEntry = {
      state: {},
      version: 1,
      updatedAt: now,
      cachedAt: now,
    };
    memoryVault = emptyEntry;
    return emptyEntry;
  }

  const row = res.rows[0];
  let parsedState: Record<string, unknown> = {};
  try {
    parsedState = JSON.parse(String(row.data || '{}'));
  } catch {
    parsedState = {};
  }

  const entry: VaultEntry = {
    state: parsedState,
    version: Number(row.version || 1),
    updatedAt: Number(row.updated_at || now),
    cachedAt: now,
  };

  memoryVault = entry;
  return entry;
}

function mergeById(serverArr: unknown, clientArr: unknown): unknown[] {
  const sList = Array.isArray(serverArr) ? serverArr : [];
  const cList = Array.isArray(clientArr) ? clientArr : [];
  const map = new Map<string, Record<string, unknown>>();

  for (const item of sList) {
    if (item && typeof item === 'object' && 'id' in item) {
      const rec = item as Record<string, unknown>;
      map.set(String(rec.id), rec);
    }
  }

  for (const item of cList) {
    if (item && typeof item === 'object' && 'id' in item) {
      const rec = item as Record<string, unknown>;
      const key = String(rec.id);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, rec);
      } else {
        const existingTs = Number(existing.updatedAt || existing.timestamp || 0);
        const incomingTs = Number(rec.updatedAt || rec.timestamp || 0);
        map.set(key, incomingTs >= existingTs ? { ...existing, ...rec } : existing);
      }
    }
  }

  return Array.from(map.values());
}

function smartMergeStates(
  serverState: Record<string, unknown>,
  clientState: Record<string, unknown>
): Record<string, unknown> {
  const merged: Record<string, unknown> = {
    ...serverState,
    ...clientState,
  };

  const arrayKeys = ['employees', 'records', 'lateAlerts', 'departureBoards', 'bugLogs'];
  for (const key of arrayKeys) {
    if (key in serverState || key in clientState) {
      merged[key] = mergeById(serverState[key], clientState[key]);
    }
  }

  if (
    serverState.settings &&
    typeof serverState.settings === 'object' &&
    clientState.settings &&
    typeof clientState.settings === 'object'
  ) {
    merged.settings = {
      ...(serverState.settings as Record<string, unknown>),
      ...(clientState.settings as Record<string, unknown>),
    };
  }

  return merged;
}

export async function GET(req: NextRequest) {
  try {
    const clientVersion = Number(req.nextUrl.searchParams.get('v') || '0');
    const vault = await readVaultFastest(false);

    if (clientVersion > 0 && clientVersion === vault.version) {
      return NextResponse.json(
        {
          unchanged: true,
          version: vault.version,
          updatedAt: vault.updatedAt,
        },
        { headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        unchanged: false,
        state: vault.state,
        version: vault.version,
        updatedAt: vault.updatedAt,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Gagal membaca data Turso',
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const incomingState =
      body?.state && typeof body.state === 'object'
        ? (body.state as Record<string, unknown>)
        : (body as Record<string, unknown>);
    const forceReplace = Boolean(body?.forceReplace);
    const skipEchoState = Boolean(body?.skipEchoState);

    const currentVault = await readVaultFastest(true);
    const nextState = forceReplace
      ? incomingState
      : smartMergeStates(currentVault.state, incomingState);

    const nextVersion = currentVault.version + 1;
    const now = Date.now();

    const client = getTursoClient();
    await ensureVaultTable(client);

    await client.execute({
      sql: `
        INSERT INTO fast_absensi_vault (id, data, version, updated_at)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          data = excluded.data,
          version = excluded.version,
          updated_at = excluded.updated_at
      `,
      args: ['primary', JSON.stringify(nextState), nextVersion, now],
    });

    memoryVault = {
      state: nextState,
      version: nextVersion,
      updatedAt: now,
      cachedAt: now,
    };

    if (skipEchoState) {
      return NextResponse.json(
        {
          ok: true,
          version: nextVersion,
          updatedAt: now,
        },
        { headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        state: nextState,
        version: nextVersion,
        updatedAt: now,
      },
      { headers: NO_CACHE_HEADERS }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : 'Gagal menyimpan data ke Turso',
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
