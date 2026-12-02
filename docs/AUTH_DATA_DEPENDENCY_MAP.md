# FAST ABSENSI PRO MFR — Data Dependency Map & Safe Auth Preparation

**Branch:** `workers-staging-prep`  
**Purpose:** Prepare the authentication integration without changing application behavior or touching any database.  
**Status:** Source inspection only.

## 1. Main application is the primary integration target

The root route `app/page.tsx` defines the main product model:

- Employee: `id`, `emp_code`, `full_name`, `role` (ADMIN/MANAGER/STAFF), `department`, `pin_code`, shift/schedule, device metadata, QR state.
- Attendance: `client_uuid`, `employee_id`, `emp_code`, `full_name`, `entry_type`, `punched_at`, offline-sync and device/location evidence.
- Additional state: locations, weekly schedules, per-employee QR state/notifications, office QR, cooldown and late tolerance, company logo, schedule poster, deleted UUID tombstones, and Gemini health report.

The root page calls `/api/absen` for initial state, login verification, offline punch synchronization, employee writes, settings, QR, logos, schedule posters, attendance edits/deletes and schedule reconciliation. The root page expects a single state-shaped API response with `ok` and named fields; a generic `{success,data}` key/value response is not compatible.

## 2. Existing data stores and their boundaries

| Store | Current use visible in source | Migration decision |
|---|---|---|
| `absensi_store` via `lib/db.ts` | Generic JSON key/value storage used by the root app's intended `/api/absen` contract | Keep as the root app's initial compatibility store until every key and writer is mapped. Do not replace or bulk-transform yet. |
| `karyawan`, `jadwal_keberangkatan`, `log_absensi` via `/api/karyawan` | Separate legacy employee/schedule/log API | Treat as legacy/parallel data. Do not merge into the root model without proving active callers and matching records. |
| `allin_settings`, `allin_employees`, `allin_attendance` via `/api/all-in` | Separate application/data model and action set | Treat as a separate app surface. Do not assume it is the root app's canonical data. |

The repository currently contains three incompatible models. A canonical model cannot safely be selected by table names alone. The root app's own type definitions and endpoint contract make `absensi_store` the compatibility boundary for the first root-app auth rollout, not a proven normalized long-term schema.

## 3. Authentication dependencies that must be migrated together

### 3.1 Root client currently trusts browser state
The root page stores `absensi_v12_staff_logged_in`, employee ID/code, a PIN map, employee cache, and attendance queue in localStorage. It attempts a local employee/PIN match before or alongside server login. Those values are useful for UI/offline continuity only; they cannot authorize server-side reads or writes.

### 3.2 PIN is duplicated across multiple surfaces
- Employee objects contain `pin_code`.
- `absensi_v12_pin_map` stores PINs in localStorage.
- `buildEmployeeQrPayload()` embeds `PIN:<pin>` into the QR payload.
- Default client employee records contain sample PINs.

A server hash migration must not return hashes to the client, must stop publishing PINs in QR codes, and must include a controlled QR reissue/reset plan. The legacy QR parser and offline login need a transition period; removing PIN fields in one step would break current flows.

### 3.3 Session helper integration constraints
`lib/server-auth.ts` currently provides PBKDF2 PIN hashing, random opaque session tokens, hashed session-token storage, cookie helpers and origin checking. Important constraints before wiring it:
- `createSession()` accepts a role from its caller. A route must load the employee record and derive the role from trusted server-side data; never trust role or user ID supplied by the browser.
- `ensureSessionTable()` creates `auth_sessions` on first use through the configured shared `getDb()`. It must only be exercised against a dedicated staging database until an approved migration.
- `getSession()` currently returns the role stored in the session row. Future role changes/deactivation should revoke sessions or re-check current employee status and role.
- The cookie is host-only `__Host-` prefixed, which requires HTTPS, `Path=/`, and no Domain attribute. Local HTTP development needs an explicitly separate cookie strategy or HTTPS.
- Origin checking rejects requests without an Origin header. Confirm all supported clients and same-origin deployment behavior before enabling it globally.

## 4. Safe staged target contract

The first auth integration should be additive and narrowly scoped:

1. `POST /api/auth/login`: validate employee code and PIN; query the chosen root-app identity source; verify a stored hash; derive role server-side; create session; return only a sanitized employee profile (no PIN/hash).
2. `GET /api/auth/session`: return sanitized current-user information from the server session, or 401.
3. `POST /api/auth/logout`: revoke the current session and clear the cookie.
4. A protected root API layer: require a valid session before state reads and writes. Role-check every administrative action server-side, not only in React.
5. Offline punch sync: accept only a valid session/device-bound offline credential or require re-authentication before sync. Never accept a localStorage marker as proof of identity.
6. QR: replace PIN-bearing payloads with random opaque, revocable tokens. Keep old QR parsing in a time-limited migration path only; never treat the old embedded PIN as a new secure credential.

The API state response should expose public employee fields only. PIN hashes and raw PINs must never be part of `GET /api/absen`, employee lists, audit output, or error messages.

## 5. Proposed compatibility rollout

**Phase A — inventory (this document):** identify data stores, UI dependencies, login and QR dependencies. No runtime changes.

**Phase B — staging fixtures:** create an isolated disposable Turso database with synthetic employees, settings and attendance. Verify the connection target explicitly before any schema creation. No production credentials.

**Phase C — auth endpoints:** implement login/session/logout using the existing helper, with server-side role lookup, validation, generic login errors, rate limiting, and tests. Keep existing attendance APIs untouched until tests pass.

**Phase D — shadow compatibility:** add session-aware client capability and sanitized profile handling in staging while retaining an explicit fallback plan for offline clients. Do not silently allow unauthenticated fallback on protected server routes.

**Phase E — API authorization:** migrate each action in `/api/absen` to an allowlisted handler and role matrix; add CSRF/origin protections, payload limits, and ownership checks. Test every action and offline queue behavior.

**Phase F — PIN/QR migration:** hash credentials through a controlled reset/rotation process; remove plaintext client caches and reissue opaque QR tokens. This requires an explicit user-facing rollout because existing QR labels and offline devices may stop working.

**Phase G — production proposal:** only after staging verification, provide a backup/restore plan and exact production change list for separate explicit approval.

## 6. Role matrix — provisional, requires product confirmation

| Operation | STAFF | MANAGER | ADMIN |
|---|---:|---:|---:|
| View own profile/session | Yes | Yes | Yes |
| Submit own attendance punch | Yes | Yes | Yes |
| View team attendance | No by default | Proposed | Yes |
| Create/edit employees | No | Proposed limited | Yes |
| Delete employees | No | No by default | Yes |
| Change global location/QR/rules/logo/schedule | No | No by default | Yes |
| Edit/delete attendance records | No | Proposed limited | Yes |

This is a conservative proposal, not an implemented authorization policy. Confirm manager scope and attendance visibility before coding.

## 7. Known blockers before implementation

- Confirm which root-app employee source is authoritative and how it relates to the three stores.
- Map every key stored in `absensi_store` and every `/api/absen` action to its read/write paths.
- Identify active consumers of `/api/karyawan` and `/api/all-in`; the visible `app/karyawan/page.tsx` is a browser bridge to `/murinda-sync.js`, not an employee CRUD page.
- Define offline authentication/device trust and revocation semantics.
- Define old QR label migration and expiry.
- Obtain a dedicated staging database URL/token through server-side secret configuration; never paste credentials into chat or commit them.
- Add integration tests and prove backup/restore before any production change.

## 8. Explicitly not done

- No source application behavior changed.
- No schema migration or database connection was executed.
- No production or staging credentials were read, requested, or changed.
- No deployment, Vercel, Cloudflare, DNS, or secret setting was changed.
- No build, typecheck, lint, integration, or end-to-end test was run.
