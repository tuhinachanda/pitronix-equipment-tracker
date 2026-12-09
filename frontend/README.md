# Pitronix Equipment Tracker — Frontend UI

Standalone equipment tracking web application built with Vite, React, and TypeScript. Data is seeded on first visit and persisted locally in `localStorage`.

## Prerequisites & Runtime Versions

- **Node.js**: `>= 20.15.0` (verified on `v20.15.0`)
- **npm**: `>= 10.8.3` (verified on `10.8.3`)
- **Framework / Build Tools**: React `^18.3.1`, TypeScript `^5.6.3`, Vite `^5.4.11`
- **Testing**: Vitest `^2.1.8`, `@testing-library/react` `^16.1.0`, `@testing-library/jest-dom` `^6.6.3`

## Setup & Run Instructions

1. Navigate to the frontend directory:

   ```bash
   cd frontend
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the local development server:

   ```bash
   npm run dev
   ```

   Open the local URL printed by Vite (typically `http://localhost:5173`).

4. Build for production (runs TypeScript type checking + Vite bundle):

   ```bash
   npm run build
   ```

5. Preview the production build locally:

   ```bash
   npm run preview
   ```

6. Run automated component & unit tests:

   ```bash
   npm test
   ```

## Component Structure

```text
frontend/
├── index.html
├── package.json
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vite.config.ts
├── vitest.config.ts
└── src/
    ├── App.tsx                       # Root state, filtering, persistence orchestration, feedback banners
    ├── App.test.tsx                  # Vitest + Testing Library integration tests
    ├── main.tsx                      # React entry point
    ├── index.css                     # Responsive desktop/mobile styling & high-contrast focus states
    ├── types/
    │   └── equipment.ts              # Equipment, category, status, form, and error types
    ├── data/
    │   └── sampleEquipment.ts        # Initial 6 sample equipment records
    ├── utils/
    │   ├── formatters.ts             # Human-readable ISO date formatting
    │   ├── storage.ts                # localStorage load/save, one-time seed tracking, ID generator
    │   └── validation.ts             # Field validation & case-insensitive serial number uniqueness
    └── components/
        ├── Icons.tsx                 # Accessible inline SVG icons (aria-hidden)
        ├── CategoryBadge.tsx         # Category pill combining icon + label
        ├── StatusBadge.tsx           # Unboxed neutral status display combining icon + text
        ├── EquipmentTable.tsx        # Desktop table + mobile card layout
        ├── PaginationControls.tsx    # Previous/Next controls and Page X of Y indicator
        ├── EquipmentFormModal.tsx    # Add / Edit modal with field-level errors & immutable metadata
        ├── DeleteConfirmModal.tsx    # Explicit delete confirmation dialog
        └── EmptyState.tsx            # Distinct empty-inventory and no-matching-results states
```

## State Management & `localStorage` Approach

- **State Management**: Application state is managed in `App.tsx` with React `useState`, `useEffect` (page clamping on deletion), and derived `useMemo` selectors for:
  - Filtered equipment list (combining case-insensitive substring `searchQuery` across `name` and `serialNumber`, exact `categoryFilter`, and exact `statusFilter`).
  - Client-side pagination (`ITEMS_PER_PAGE = 4`, defaulting 6 sample records to 2 pages, auto-resetting to Page 1 when filters/search change, and clamping when deleting the last item on the final page).
  - Summary counts (`Total`, `Active`, `Under Maintenance`, `Inactive` with live percentages).
  - Modal state (`isFormOpen`, `editingItem`, `deleteTarget`) and visible feedback banners (`success` / `error`).
- **`localStorage` Persistence (`src/utils/storage.ts`)**:
  - Records are stored under `pitronix_equipment_records_v1`.
  - First-visit seeding is tracked separately with `pitronix_equipment_seeded_v1 = "true"` so deleting all or some sample items persists across page refreshes rather than re-seeding on every load.
  - All `getItem`, `setItem`, and `JSON.parse` calls are wrapped in `try/catch`. If storage is disabled, full (`QuotaExceededError`), or corrupted, the app never crashes—it displays a clear `role="alert"` error banner explaining the storage failure while keeping in-memory operations usable.
- **Case-Insensitive Serial Number Uniqueness Rule (`src/utils/validation.ts`)**:
  - Serial numbers keep their user-entered display casing (e.g., `SN-EL-1001`), while uniqueness is enforced case-insensitively (`serialNumber.trim().toLowerCase()`) during both **Add** and **Edit**.
  - Editing an item preserves its auto-generated `id` and `createdAt`, allows updating its own serial number casing, and blocks collisions with any other record's serial number.

## Accessibility Highlights

- Visible `<label htmlFor="...">` elements on all inputs and filters.
- Error messages linked via `aria-invalid` and `aria-describedby`, paired with warning icons and descriptive text (never color alone).
- Status cells always pair distinct monochrome icons with text labels (`Active`, `Under Maintenance`, `Inactive`) in an unboxed neutral layout.
- Modals use `role="dialog"` + `aria-modal="true"`, move focus inside on open, close on `Escape` or backdrop click, and restore focus to the triggering element on close.
- Keyboard-accessible buttons and `:focus-visible` outlines (`3px` solid ring).
- Responsive layout switches cleanly from a full desktop table (`>= 768px`) to stacked accessible cards (`< 768px`).

## Assumptions, Limitations & Unfinished Work

- **Assumptions**:
  - Standalone client-only mode: this UI intentionally operates independently using `localStorage` rather than requiring the `./backend` API server to be running.
  - Leading/trailing whitespace is trimmed from `name`, `serialNumber`, and `location` on save.
- **Limitations**:
  - Data is local to the current browser origin and does not sync across devices or browsers.
  - Table column headers display visual sort indicator icons (`SortArrowsIcon`), while rows currently preserve default newest-added / sample order (interactive column sorting and CSV import/export are left as future enhancements).
- **Potential Future Work**:
  - Optional API integration mode connecting to `./backend` (`VITE_API_BASE_URL`) when a shared SQLite backend is desired.
  - Interactive column sorting, CSV export, and audit history logs.

## Approximate Time Spent

- Approximately 2 hours total across Vite/TypeScript setup, validation and `localStorage` persistence logic, responsive/accessible components, visual polish, client-side pagination, automated Vitest suite (`8` tests), and documentation.

## AI Usage Note

- An AI coding assistant (Antigravity IDE / Gemini) was used to author and iterate on the React/TypeScript components, CSS layout, Vitest + Testing Library test suite, and documentation, with all builds and automated tests executed and verified locally.

## Manual Verification Checklist

- [ ] **First Visit Seed & Initial Pagination**: Open the app in a clean browser/incognito tab and confirm 6 sample records are seeded (`Showing 1–4 of 6`, `Page 1 of 2`).
- [ ] **Add & Validation**: Click **Add Equipment**, submit blank fields to verify field-level errors, test a `> 100` character name, test a duplicate serial number in lowercase (e.g., `sn-el-1001`), then submit a valid record and verify the success banner and new row on Page 1.
- [ ] **Edit & Immutable Fields**: Click **Edit** on a row, verify Equipment ID and Created Date are shown as read-only/unchanged, try colliding with another item's serial number, then update location/status and save.
- [ ] **Search + Category + Status Filters**: Search by partial name or serial number and combine with Category and Status dropdown filters; confirm all three work together, reset pagination to Page 1, and trigger **No matching equipment found** -> click **Reset Search & Filters** (or **Clear Filters** in the toolbar).
- [ ] **Pagination Navigation & Clamping**: Click **Next** to view Page 2, **Previous** to return to Page 1, and delete all items on Page 2 to confirm automatic clamping back to `Page 1 of 1`.
- [ ] **Delete Confirmation & Empty State**: Click **Delete**, cancel once to verify nothing is removed, then confirm deletion. Delete all remaining records to verify the **No equipment tracked yet** empty state (**Add First Equipment** button).
- [ ] **Refresh Persistence**: Reload the page after adding, editing, and deleting records and confirm all changes persist.
- [ ] **Keyboard & Mobile Check**: Navigate controls with `Tab` / `Shift+Tab`, close modals with `Escape`, and resize viewport to `< 768px` (e.g., `375px` width) to confirm stacked mobile cards with side-by-side Edit/Delete buttons and no horizontal overflow.
