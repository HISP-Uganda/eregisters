Title: Build admin medicine-to-unit mapping
Type: task
Status: resolved
Blocked by: 02, 03

## Question

Build and verify the agreed unit-sidebar administration setting, mapping storage, validation, and offline availability. The admin must be able to select the medicine and unit option sets and the source medicine and target dispensing unit data elements, choose a default unit, search and assign exceptions from the large medicine catalog, move or remove explicit assignments, and save the shared setting.

Use the separate Data Store key and local cache chosen in [Decide mapping storage and lifecycle](03-decide-mapping-storage-and-lifecycle.md). Preserve the last good cache offline, validate selected metadata and option codes, detect a stale admin revision before saving, and verify the key's read/write sharing on the target DHIS2 instance. The stale-save check is best-effort because the documented API offers no atomic conditional update.

Warn when a DHIS2 program rule can assign or hide the selected target data element; the rule can prevent the automatic value or a clinician override.

## Resolution

Implemented the Administration → Medicine Units page, sparse mapping with a default, live option-set and stage-field selectors, unit-sidebar counts, search, bulk selection, moves and removal, missing-reference repair, program-rule warning, and server-first save with a revision comparison. Added a dedicated Data Store key, SQLite/Dexie metadata row, boot and metadata-refresh pull, cross-tab notification, and offline last-good retention.

Save now reads the key's DHIS2 sharing metadata, changes public access to read-only if needed, and reads it back before reporting success. The target instance redirects unauthenticated API requests to `/eregistry/login/`, so an actual key's sharing could not be inspected from this workspace. Ticket 07 should verify that flow with an authenticated admin and a field user.

Verification: 19 focused Vitest tests passed, TypeScript check passed, Ant Design lint found no issues, and the production build passed. See `docs/superpowers/plans/2026-12-02-medicine-unit-admin.md`.

Follow-up fix: the medicine and unit data-element selectors initially had no choices because the program-stage response contains ID-only data-element references. The page now resolves each stage ID through the full `dataElements` metadata map before filtering by selected option set. A focused regression test reproduces the empty-list failure and passes with the fix.

Second follow-up: users still saw empty selectors when the chosen option sets had no matching stage field. The selectors now list every Medicines and Supplies field, put compatible fields first, label other fields with their option set ID, and show an explicit warning if cached stage metadata has no fields. Save still requires each chosen field to use its selected option set. Regression tests cover mismatched sets and missing metadata rows.
