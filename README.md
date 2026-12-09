# Pitronix Equipment Tracker

Monorepo containing two standalone, independently runnable applications for tracking lab and workshop equipment:

- **`./frontend`**: Standalone React + Vite + TypeScript web application persisting records in browser `localStorage`.
- **`./backend`**: Standalone Node.js + Express + SQLite REST API persisting records in a local SQLite database.

Both applications share the same core domain rules (required fields, max-100-character name limit, allowed `category` and `status` enums, immutable `id` and created timestamp, and case-insensitive unique serial numbers) while running and persisting independently without coupling to one another.

---

## Repository Structure

```text
pitronix-equipment-tracker/
├── README.md                          # Root project overview, architecture, API examples, and checklist
├── .gitignore
├── frontend/                          # Standalone React + Vite + TypeScript UI (localStorage)
│   ├── README.md
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
│   ├── vite.config.ts
│   ├── vitest.config.ts
│   └── src/
│       ├── App.tsx                    # Root state, filtering, pagination, persistence, banners
│       ├── App.test.tsx               # Vitest + Testing Library integration tests (8 tests)
│       ├── main.tsx
│       ├── index.css                  # Grounded slate-steel theme & responsive mobile cards
│       ├── types/equipment.ts         # Domain & filter TypeScript definitions
│       ├── data/sampleEquipment.ts    # 6 sample records seeded on first visit
│       ├── utils/
│       │   ├── formatters.ts          # ISO date formatting
│       │   ├── storage.ts             # Safe localStorage load/save & one-time seed marker
│       │   └── validation.ts          # Field validation & case-insensitive serial uniqueness
│       └── components/
│           ├── Icons.tsx              # Accessible inline SVG icons (aria-hidden)
│           ├── CategoryBadge.tsx      # Category pill with icon + text
│           ├── StatusBadge.tsx        # Unboxed neutral status display (icon + text)
│           ├── EquipmentTable.tsx     # Desktop 8-column table + < 768px mobile cards
│           ├── PaginationControls.tsx # Previous/Next buttons & Page X of Y indicator
│           ├── EquipmentFormModal.tsx # Add / Edit dialog with inline errors
│           ├── DeleteConfirmModal.tsx # Explicit confirmation dialog before deletion
│           └── EmptyState.tsx         # Distinct empty-inventory vs. no-results states
└── backend/                           # Standalone Node.js + Express + SQLite REST API
    ├── README.md
    ├── .env.example                   # Sample environment configuration (no secrets)
    ├── package.json
    ├── tests/
    │   └── equipment.test.js          # node:test + supertest API & persistence suite (21 tests)
    └── src/
        ├── app.js                     # Express app factory (CORS, JSON error handling, routes)
        ├── server.js                  # Server entrypoint, startup migrations & one-time seed
        ├── config.js                  # Environment configuration loader
        ├── validation/
        │   └── equipmentValidator.js  # Create & partial-update payload validation
        ├── routes/
        │   └── equipment.js           # Parameterized CRUD, search/status filters & opt-in pagination
        └── db/
            ├── connection.js          # SQLite connection setup (WAL + foreign_keys)
            ├── migrate.js             # Transactional SQL migration runner
            ├── seed.js                # Idempotent sample data & one-time db_meta seed guard
            └── migrations/
                └── 001_init.sql       # equipment + db_meta tables & case-insensitive unique index
```

---

## Prerequisites & Setup Commands

- **Required Node.js**: `>= 20.15.0` (verified on `Node.js v20.15.0`, `npm 10.8.3`).

### Frontend (`./frontend`)

```bash
cd frontend
npm install

# Run local dev server (default: http://localhost:5173)
npm run dev

# Run automated component/integration tests (Vitest)
npm test

# Type-check and build production bundle
npm run build

# Preview production build
npm run preview
```

### Backend (`./backend`)

```bash
cd backend
npm install

# Create local .env from .env.example (no secrets required)
cp .env.example .env

# Run migrations and seed sample data manually (optional; server runs both on fresh start)
npm run migrate
npm run seed

# Start API server (default: http://localhost:3001)
npm start
# Or with auto-reload in development:
npm run dev

# Run automated API & persistence tests (node:test + supertest)
npm test
```

---

## Frontend Architecture (`./frontend`)

- **Component Structure & State Management**:
  - `App.tsx` manages inventory records, active filters (`searchQuery`, `categoryFilter`, `statusFilter`), pagination (`currentPage`), modal targets, and feedback banners (`success` / `error`) via React `useState`, `useEffect`, and `useMemo`.
  - Derived selectors compute live KPI totals/percentages (`Total Equipment`, `Active`, `Under Maintenance`, `Inactive`) and the filtered/paginated slice.
- **`localStorage` Persistence & Error Handling (`src/utils/storage.ts`)**:
  - Records persist under `pitronix_equipment_records_v1`; first-visit seeding is tracked separately with `pitronix_equipment_seeded_v1` so deleting sample records survives page refreshes instead of re-seeding.
  - All `localStorage.getItem`, `setItem`, and `JSON.parse` calls are wrapped in `try/catch`. Storage failures (blocked storage, `QuotaExceededError`, or malformed JSON) are surfaced through a visible `role="alert"` banner without crashing the session.
- **Validation Rules (`src/utils/validation.ts`)**:
  - `id` and `createdAt` are auto-generated on creation and shown as read-only/immutable on edit.
  - `name` (trimmed, required, max `100` characters), `serialNumber` (trimmed, required), `location` (trimmed, required), `category` (`"Electrical" | "Mechanical" | "Other"`), and `status` (`"Active" | "Under Maintenance" | "Inactive"`) are validated with field-level inline error messages linked via `aria-invalid` and `aria-describedby`.
  - **Case-insensitive serial number uniqueness**: `serialNumber` preserves user-entered casing for display while rejecting duplicates regardless of letter case (`SN-EL-1001` collides with `sn-el-1001`) on both Add and Edit.
- **Search, Filtering, Ordering & Client-Side Pagination**:
  - Live search matches `name` or `serialNumber` (case-insensitive substring) and combines cleanly with **Filter by Category** and **Filter by Status** dropdowns.
  - Records display in newest-added / seeded order (table headers include subtle visual sort indicator icons; interactive column sorting is noted under Limitations).
  - Client-side pagination (`ITEMS_PER_PAGE = 4`, showing `Page 1 of 2` for the 6 seeded items) provides `Previous` / `Next` buttons, auto-resets to Page 1 whenever search or filters change, and clamps `currentPage` if deleting the last item on the final page.
- **Accessibility & Responsive Design**:
  - Visible `<label htmlFor="...">` bindings, keyboard-accessible controls, `Escape`-to-close modals with focus restoration, and `:focus-visible` rings.
  - Status is never communicated by color alone: the Status column renders clean unboxed neutral text paired with a distinct monochrome icon (`CheckCircleIcon`, `WrenchIcon`, `PauseCircleIcon`), and Category pills pair icons with labels.
  - Desktop displays a full 8-column table (`max-width: 1360px` container); viewports `< 768px` switch cleanly to stacked mobile cards with side-by-side `Edit` and `Delete` action buttons.

---

## Backend Architecture (`./backend`)

- **Express + SQLite Setup**:
  - `src/db/connection.js` opens SQLite via `better-sqlite3` with `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL` for file-backed databases.
  - `src/db/migrate.js` executes ordered SQL files in `src/db/migrations/` (`001_init.sql`) inside transactions and records applied migrations in `schema_migrations`.
  - `src/db/seed.js` provides 6 sample records via `INSERT OR IGNORE` (idempotent on repeated `npm run seed` runs) and `seedOnceIfNeeded` (tracked via `db_meta`) so user deletions persist across server restarts.
  - All SQL queries use `?` placeholders; `LIKE` wildcards (`\`, `%`, `_`) in `search` are escaped.
- **Environment Configuration (`.env.example`)**:
  - `PORT=3001`, `DB_PATH=./data/equipment.db`, `CORS_ORIGIN=*` (supports `*`, a single origin, or comma-separated origins for local frontend dev), `AUTO_SEED=true`. No secrets or credentials are committed.
- **Choice of `PATCH` for Partial Updates**:
  - `PATCH /equipment/:id` is used instead of `PUT` so clients can update individual fields (e.g., `status` or `location`) without resending the full record. Both `id` and `created_at` are explicitly stripped from update payloads so they remain immutable.
- **Case-Insensitive Unique `serial_number`**:
  - Enforced both in SQLite (`serial_number TEXT NOT NULL COLLATE NOCASE` plus `CREATE UNIQUE INDEX idx_equipment_serial_number_ci ON equipment (LOWER(serial_number))`) and in the route handler, returning `409 Conflict` on collisions across `POST` and `PATCH` while allowing a record to update its own casing.
- **Opt-In Pagination (`?page=&limit=`)**:
  - Calling `GET /equipment` without `page` or `limit` returns the full matching JSON array `[...]` for backward compatibility.
  - Providing `page` and/or `limit` validates positive integers (`400` on `0`, negative numbers, decimals, or non-integers), applies SQL `LIMIT` and `OFFSET` after `search` and `status` filters, and returns `{ data, pagination: { page, limit, total, totalPages } }`.

### Backend API Reference (`curl` Examples & Responses)

#### 1. Create Equipment — `POST /equipment`

```bash
curl -s -X POST http://localhost:3001/equipment \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Keysight Oscilloscope",
    "serial_number": "KS-OSC-4001",
    "category": "Electrical",
    "status": "Active",
    "location": "Lab A - Bench 4"
  }'
```

`201 Created`:
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Keysight Oscilloscope",
  "serial_number": "KS-OSC-4001",
  "category": "Electrical",
  "status": "Active",
  "location": "Lab A - Bench 4",
  "created_at": "2026-12-09T05:00:00.000Z"
}
```

#### 2. List / Filter / Paginate — `GET /equipment`

```bash
# Unpaginated (default array response)
curl -s "http://localhost:3001/equipment?search=fluke&status=Under%20Maintenance"

# Opt-in pagination
curl -s "http://localhost:3001/equipment?page=1&limit=4"
```

`200 OK` (paginated):
```json
{
  "data": [
    {
      "id": "eq-sample-006",
      "name": "Snap-on Digital Torque Wrench",
      "serial_number": "SN-MC-2003",
      "category": "Mechanical",
      "status": "Under Maintenance",
      "location": "Workshop B",
      "created_at": "2026-01-22T16:00:00.000Z"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 4,
    "total": 6,
    "totalPages": 2
  }
}
```

#### 3. Get Single Record — `GET /equipment/:id`

```bash
curl -s http://localhost:3001/equipment/eq-sample-001
```

`200 OK`: returns the matching equipment JSON object.

#### 4. Partial Update — `PATCH /equipment/:id`

```bash
curl -s -X PATCH http://localhost:3001/equipment/eq-sample-001 \
  -H "Content-Type: application/json" \
  -d '{
    "status": "Under Maintenance",
    "location": "Calibration Room"
  }'
```

`200 OK`: returns the updated equipment JSON object with original `id` and `created_at` preserved.

#### 5. Delete Record — `DELETE /equipment/:id`

```bash
curl -s -X DELETE http://localhost:3001/equipment/eq-sample-001
```

`200 OK`:
```json
{
  "message": "Equipment deleted successfully",
  "id": "eq-sample-001"
}
```

#### Error Responses (`400`, `404`, `409`)

- **`400 Bad Request`** (validation failure, invalid JSON, or invalid pagination parameter):
  ```json
  {
    "error": "Validation failed",
    "details": ["name must be at most 100 characters"]
  }
  ```
- **`404 Not Found`** (missing record ID):
  ```json
  {
    "error": "Equipment not found"
  }
  ```
- **`409 Conflict`** (case-insensitive duplicate `serial_number` on `POST` or `PATCH`):
  ```json
  {
    "error": "An equipment record with this serial_number already exists"
  }
  ```

---

## Assumptions, Limitations & Approximate Time Spent

- **Assumptions**:
  - `./frontend` and `./backend` are evaluated as standalone applications (browser `localStorage` vs. Express + SQLite), without authentication/authorization.
  - Whitespace around `name`, `serial_number`, and `location` is trimmed before validation and storage; whitespace-only values are rejected.
- **Limitations & Unfinished Work**:
  - Frontend data does not sync across browsers or call the `./backend` API directly (`VITE_API_BASE_URL` integration is a straightforward next step).
  - Frontend table headers display visual sort indicator icons (`SortArrowsIcon`), while interactive multi-column sorting and CSV export remain unimplemented future enhancements.
- **Approximate Time Spent**:
  - Roughly **3.5 hours total** (~2 hours for frontend implementation, visual refinement, pagination, and Vitest suite; ~1.5 hours for backend schema/migrations/seeding, REST API, opt-in pagination, `node:test` + `supertest` suite, and documentation), within the 6–8 hour guideline.

## AI Usage Notes

- An AI coding assistant (**Antigravity IDE / Gemini**) and official tool documentation were used to scaffold, refine, and test the React/TypeScript frontend, Express/SQLite backend, automated test suites (`Vitest` and `node:test` + `supertest`), and project READMEs.
- All code, validation rules, database queries, CSS layouts, and tests were reviewed, executed, and verified locally, and can be explained or modified directly during review.

---

## Manual Verification Checklist

- [ ] **First Load & Seeded Pagination (`./frontend`)**: Open the UI in a clean browser/incognito window and confirm 6 sample records are seeded, displaying `4` rows on `Page 1 of 2` (`Showing 1–4 of 6`).
- [ ] **Add & Field Validation (`./frontend` & `./backend`)**: Submit empty fields, a `> 100`-character name, and a case-insensitive duplicate serial number (e.g., `sn-el-1001`) to verify inline errors (`400`/`409` on backend), then add a valid record and verify it appears cleanly.
- [ ] **Edit & Immutable Fields**: Edit an existing record, confirm `id` and created timestamp remain unchanged, verify duplicate serial number collision is blocked, and save a valid update.
- [ ] **Search + Category + Status Filters**: Combine partial name/serial search with Category and Status dropdowns; confirm matching rows update, pagination resets to Page 1, and unmatched queries show the distinct no-results state with reset button.
- [ ] **Delete Confirmation & Clamping**: Click **Delete**, cancel once to verify nothing is deleted, then confirm deletion. Delete all items on Page 2 to confirm automatic clamping to `Page 1 of 1`, and delete all records to verify the distinct empty-inventory state.
- [ ] **Refresh & Restart Persistence**: Refresh the browser (`./frontend`) and restart the Express server (`./backend`) after adds, edits, and deletions (including deleting sample items) to verify all changes persist without deleted sample records returning.
- [ ] **Accessibility & Mobile Check**: Navigate with `Tab` / `Shift+Tab`, close modals with `Escape`, verify unboxed icon+text Status rendering, and test at `< 768px` width (`375px`) to confirm stacked mobile cards with side-by-side **Edit** / **Delete** buttons.
