# Medicine Unit Administration Implementation Plan

> **For agentic workers:** Use the Wayfinder map at `.scratch/medicine-dispensing-units/map.md`. This plan covers only ticket "Build admin medicine-to-unit mapping"; auto-fill is a later ticket. Work test-first and do not commit unless asked.

**Goal:** Let an administrator configure medicine and unit metadata, a default unit, and sparse medicine exceptions in a shared, offline-available setting.

**Architecture:** Store one JSON value under `dataStore/eregisters/medicine-dispensing-units` and one local metadata config row. Keep the last good local value on network failure. Render the approved unit-sidebar interaction with live option metadata and validate all references before save.

**Tech Stack:** React, antd 6, DHIS2 App Runtime, XState metadata sync, SQLite/Dexie metadata store, Vitest.

---

### Task 1: Config model and validation

**Files:** `src/medicine-units/config.ts`, `src/medicine-units/__tests__/config.test.ts`

- [x] Write a failing test for valid config, missing metadata, one-unit-per-medicine assignment, and removal.
- [x] Run the focused test and confirm the expected failure.
- [x] Implement the config shape and pure validation/assignment helpers.
- [x] Run the focused test to green.

### Task 2: Shared storage and offline cache

**Files:** `src/machines/sync-metadata-actors.ts`, `src/machines/sync.ts`, `src/db/sqlite/schema.ts`, `src/db/metadata-operations.ts`, `src/db/reactive-config.ts`, `src/hooks/useMedicineUnitConfig.ts`

- [x] Write a failing pull test for successful fetch and offline retention.
- [x] Run it red, then implement the dedicated pull, local row, hook, and metadata sync integration.
- [x] Verify the SQLite path and migration table lists; Dexie uses its generic table-key store and has no Node IndexedDB test harness.

### Task 3: Admin screen

**Files:** `src/routes/admin.medicine-units.tsx`, `src/routes/admin.tsx`, `src/router.tsx`, `src/medicine-units/medicine-unit-admin.tsx`

- [x] Query antd component APIs before use.
- [x] Build the approved unit-sidebar layout with four metadata selectors, default, search, bulk assignment, removal, missing-reference display, and rule warning.
- [x] Save only a valid config; read the current server revision first and reject a detected stale edit. Update local cache after server success.
- [x] Implement save-time sharing correction and verification. Target API redirects to login without an authenticated session; live verification remains in ticket 07.

### Task 4: Verification

- [x] Run focused Vitest tests and TypeScript check.
- [x] Run antd lint on new UI code.
- [x] Review the diff and update the Wayfinder ticket with evidence and the live access limitation.
