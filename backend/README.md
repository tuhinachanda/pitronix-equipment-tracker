# Pitronix Equipment Tracker — Backend REST API

Standalone REST API for managing equipment records, built with Node.js, Express, and SQLite.

## Runtime & Dependency Versions

Verified in this workspace with:

- **Node.js**: `v20.15.0`
- **npm**: `10.8.3`
- **Express**: `^4.21.2`
- **SQLite Driver (`better-sqlite3`)**: `^11.7.0`
- **CORS (`cors`)**: `^2.8.5`
- **Environment (`dotenv`)**: `^16.4.7`
- **Test Runner & HTTP Assertions**: Node.js built-in `node:test` + `supertest` (`^7.0.0`)

## Setup & Installation

1. Navigate to the backend directory:

   ```bash
   cd backend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create your local environment configuration from `.env.example`:

   ```bash
   cp .env.example .env
   ```

   Environment variables in `.env.example`:

   | Variable | Default | Description |
   | --- | --- | --- |
   | `PORT` | `3001` | Port the HTTP server listens on |
   | `DB_PATH` | `./data/equipment.db` | SQLite database file path (resolved relative to `backend/`) |
   | `CORS_ORIGIN` | `*` | Allowed CORS origin (`*` or comma-separated list such as `http://localhost:5173,http://localhost:3000`) |
   | `AUTO_SEED` | `true` | Automatically seeds sample records once when initializing a fresh database |

## Database Setup & Migrations

SQLite schema migrations live in `src/db/migrations/` and are tracked in a `schema_migrations` table so each SQL migration runs once in order.

- **Run migrations manually**:

  ```bash
  npm run migrate
  ```

- **Seed sample data manually (idempotent)**:

  ```bash
  npm run seed
  ```

- **Automatic startup setup**: Starting the server (`npm start` or `npm run dev`) automatically runs pending migrations and, if `AUTO_SEED=true`, inserts the 6 sample equipment records once on a brand-new database (tracked via `db_meta`). Subsequent server restarts preserve all creates, updates, and deletions without re-inserting deleted sample records.

### Data Model & Uniqueness Rule

| Field | Type & Rules |
| --- | --- |
| `id` | Auto-generated UUID v4 string (`TEXT PRIMARY KEY`), immutable on update |
| `name` | Required string, trimmed, max 100 characters |
| `serial_number` | Required string, trimmed, **unique case-insensitively** |
| `category` | Required enum: `"Electrical"`, `"Mechanical"`, or `"Other"` |
| `status` | Required enum: `"Active"`, `"Under Maintenance"`, or `"Inactive"` |
| `location` | Required string, trimmed |
| `created_at` | Auto-generated UTC ISO-8601 timestamp, immutable on update |

**Case-Insensitive `serial_number` Rule**:
- `serial_number` preserves its original casing as entered (e.g., `SN-EL-1001`), while uniqueness is enforced **case-insensitively** at both the SQLite layer (`COLLATE NOCASE` column + `UNIQUE INDEX` on `LOWER(serial_number)`) and the API validation layer.
- Attempting to create a record with `sn-el-1001` when `SN-EL-1001` already exists returns `409 Conflict`.
- Updating a record via `PATCH /equipment/:id` to another record's serial number (regardless of case) returns `409 Conflict`, while updating a record's own serial number casing (e.g., `SN-EL-1001` -> `sn-el-1001`) succeeds with `200 OK`.

## Running the Server

- **Production / standard start**:

  ```bash
  npm start
  ```

- **Development mode (auto-reload via `node --watch`)**:

  ```bash
  npm run dev
  ```

The server listens on `http://localhost:3001` by default (health check at `GET /health`).

## Running Automated Tests

```bash
npm test
```

The test suite (`tests/equipment.test.js`) covers `21` automated tests across:
- Creating and reading equipment records (`POST /equipment`, `GET /equipment`, `GET /equipment/:id`, `GET /health`)
- Input validation (missing fields, whitespace-only values, `name` > 100 chars, invalid enums, malformed JSON, empty `PATCH` payloads, and immutability of `id` and `created_at`)
- Case-insensitive duplicate `serial_number` rejection (`409`) on both `POST` and `PATCH`
- Combined `search` (case-insensitive substring match on `name` or `serial_number`, with escaped SQL `LIKE` wildcards) and exact `status` filtering
- Opt-in pagination (`?page=&limit=`), combined search + status + pagination, out-of-range page handling, and `400` errors for invalid pagination parameters
- Missing resource handling (`404` JSON errors on `GET`, `PATCH`, and `DELETE`)
- Idempotent seeding and persistence of creates, updates, and deletions across database reopen / server restarts

## API Examples (`curl`)

### Health Check

```bash
curl -s http://localhost:3001/health
```

### Create Equipment (`POST /equipment`)

```bash
curl -i -X POST http://localhost:3001/equipment \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Keysight Oscilloscope",
    "serial_number": "KS-OSC-4001",
    "category": "Electrical",
    "status": "Active",
    "location": "Lab A - Bench 4"
  }'
```

### List Equipment (`GET /equipment`)

```bash
# All records (returns a JSON array)
curl -s http://localhost:3001/equipment

# Search by name or serial_number + exact status filter
curl -s "http://localhost:3001/equipment?search=fluke&status=Under%20Maintenance"

# Opt-in pagination (returns { data, pagination })
curl -s "http://localhost:3001/equipment?page=1&limit=4"
```

### Get Single Record (`GET /equipment/:id`)

```bash
curl -s http://localhost:3001/equipment/eq-sample-001
```

### Partial Update (`PATCH /equipment/:id`)

```bash
curl -i -X PATCH http://localhost:3001/equipment/eq-sample-001 \
  -H "Content-Type: application/json" \
  -d '{
    "status": "Under Maintenance",
    "location": "Calibration Room"
  }'
```

### Delete Record (`DELETE /equipment/:id`)

```bash
curl -i -X DELETE http://localhost:3001/equipment/eq-sample-001
```

## Design Choices

1. **`better-sqlite3` with SQL migrations**: Synchronous prepared statements keep request handlers concise, avoid callback/race-condition bugs, and ensure 100% parameterized queries. WAL journal mode is enabled for file-backed databases.
2. **One-time automatic seed tracking (`db_meta`)**: Automatic seeding runs only when `initial_seed_done` is not recorded in `db_meta`. This gives a ready-to-test dataset on first run without resurrecting records that a user intentionally deleted prior to a server restart. `npm run seed` separately uses `INSERT OR IGNORE` so manual re-runs stay idempotent.
3. **Choice of `PATCH` over `PUT` with immutable `id` and `created_at`**: Partial updates are exposed via `PATCH /equipment/:id` (rather than full replacement via `PUT`), and both `id` and `created_at` are stripped from update payloads so clients sending full record objects back cannot mutate system-generated fields.
4. **Opt-in Pagination (`?page=&limit=`)**: Leaving both `page` and `limit` omitted returns the plain JSON array `[...]` for simple clients, while providing either returns `{ data, pagination: { page, limit, total, totalPages } }` after validating positive integers and applying SQL `LIMIT` / `OFFSET` after `search` and `status` filters.
5. **Safe error handling**: Malformed JSON bodies return `400 { "error": "Invalid JSON payload" }`, database constraint errors map cleanly to `409 Conflict`, and unexpected errors return `500 { "error": "Internal server error" }` without exposing stack traces or SQL internals.

## Assumptions

- Authentication/authorization is out of scope for this standalone local service; CORS is enabled for local frontend development (`CORS_ORIGIN=*` by default).
- `name`, `serial_number`, and `location` are trimmed of leading/trailing whitespace before validation and persistence; whitespace-only strings are rejected as empty.
- Passing an empty `status` query parameter (e.g., `?status=`) is treated as "no status filter", which simplifies frontend dropdown integration.

## Time Spent

- Approximately 1.25 hours total across project setup, database schema/migrations/seeding, REST API & validation implementation, opt-in pagination, automated test suite, and documentation.

## AI Usage Notes

- An AI coding assistant (Antigravity IDE / Gemini) was used to help scaffold and iterate on the Express application, SQLite migration/seed modules, validation helpers, pagination support, automated `node:test` + `supertest` suite, and documentation. All code, API edge cases, and tests were reviewed, executed, and verified locally.
