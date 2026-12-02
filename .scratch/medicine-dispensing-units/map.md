Label: wayfinder:map
Tracker: local-markdown

# Configure medicine dispensing units in administration

## Destination

An administrator can select the medicine and dispensing unit DHIS2 option sets, select the source medicine and target dispensing unit data elements, choose a default dispensing unit, and assign medicine exceptions at the scale of roughly 26 units and 2,000 medicines. Selecting a medicine in Medicines and Supplies fills the configured target data element with its explicit unit or the default. The feature works with the app's shared settings and offline visit entry, and is built and verified.

## Notes

- This map **carries execution**: after the design decisions, task tickets build and verify the feature.
- The user chose an admin view organized by dispensing unit, with searchable bulk medicine selection.
- Each medicine belongs to at most one configured unit. Assigning it to another unit moves it.
- A single admin-selected default unit applies to medicines without an explicit assignment. This lets the admin configure the smaller exception groups instead of assigning every common medicine individually (for example, a tablet default).
- The admin explicitly chooses both option sets and both data elements: the medicine field that triggers filling and the dispensing unit field that receives the value.
- If no default is configured, an unassigned medicine leaves the unit available for manual selection. A clinician may override an automatically filled unit for that visit.
- Source vocabulary: a **medicine** and a **dispensing unit** are option codes from two admin-selected DHIS2 option sets; the saved mapping groups exception medicine codes into arrays by unit code, with one default unit code. The unit is stored in the admin-selected data element.
- Relevant code: `src/routes/admin.app-settings.tsx`, `src/routes/admin.tsx`, `src/schemas.ts` (`UIConfig`), `src/screens/main-event-capture/visit-tabs.tsx`, `src/screens/program-stage-capture/`, and `src/hooks/useMetadata.ts`. The Medicines and Supplies stage is `DA0Yt3V16AN`; its current capture mode is modal.
- The mapping uses a separate shared DHIS2 Data Store key and a separate offline cache; see [Decide mapping storage and lifecycle](issues/03-decide-mapping-storage-and-lifecycle.md) for validation, sync, access and concurrency details.
- Initial research is on branch [`research/medicine-dispensing-metadata`](https://github.com/HISP-Uganda/eregisters/blob/research/medicine-dispensing-metadata/docs/research/2026-12-02-medicine-dispensing-metadata.md). Fixed live field identifiers are no longer required because the admin selects the metadata.
- Ticket sessions should use `grilling` and `domain-modeling` for decisions and `prototype` for the admin interaction. The metadata research is resolved; authenticated DHIS2 access is no longer a prerequisite because field selection is part of administration.
- Follow local Markdown Wayfinding operations in `/Users/carapai/.agents/skills/setup-matt-pocock-skills/issue-tracker-local.md`. Do not disturb unrelated uncommitted client-list changes.

## Decisions so far

- [Identify medicine and dispensing unit metadata and capture paths](issues/01-identify-metadata-and-capture-paths.md): runtime metadata exposes option sets and their data elements; Medicines and Supplies currently uses a modal child-event form, so fixed live identifiers are unnecessary for the configurable design.
- [Prototype unit-first medicine assignment for a large catalog](issues/02-prototype-unit-first-admin-mapping.md): the user chose the unit sidebar layout with searchable bulk exception assignment and explicit selection of the medicine data element.
- [Decide mapping storage and lifecycle](issues/03-decide-mapping-storage-and-lifecycle.md): one shared, sparse mapping with a default; separate Data Store key and offline cache; stale references require repair; stale admin saves are checked before writing, with no claim of atomic protection.
- [Decide dispensing unit auto-fill behavior](issues/04-decide-auto-fill-behavior.md): a medicine change replaces or clears the unit; opening records or refreshing config does not rewrite them; program rules win over the proposed fill.
- [Build admin medicine-to-unit mapping](issues/05-build-admin-medicine-mapping.md): Administration → Medicine Units now stores a shared sparse mapping with configurable fields, option sets, a default, offline cache, validation, stale-save check, and save-time read-only public sharing verification. Live-instance access verification remains for ticket 07.
- [Build dispensing unit auto-fill in visit capture](issues/06-build-dispensing-unit-auto-fill.md): the active Medicines and Supplies modal fills or clears the configured unit on a clinician medicine change, with program-rule precedence and no opening-time or config-refresh backfill.
- [Group saved medicine assignments by dispensing unit](issues/09-group-medicine-assignments-by-unit.md): the Data Store now saves arrays of medicine codes under each unit code; existing mappings load and convert on the next admin save.
- [Reset and search the dispensing unit assignment picker](issues/10-reset-and-search-unit-assignment-picker.md): the bulk assignment picker clears after each assignment and searches unit names.

## Not yet specified

- Nothing currently.

## Out of scope

- Managing the contents of the DHIS2 option sets themselves; administrators map the options already supplied by DHIS2.
- Stock management, quantities, and dispensing transactions beyond filling the dispensing unit field.
- The dormant inline capture modes for Medicines and Supplies; revisit auto-fill there if those modes are enabled again.
