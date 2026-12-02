Title: Identify medicine and dispensing unit metadata and capture paths
Type: research
Status: resolved

## Question

What metadata relationships can the admin use to select the medicine and dispensing unit option sets and the target data element, and where does Medicines and Supplies capture and save those values? Identify any limits that later design tickets must settle. The user changed the scope from fixed live identifiers to admin-selected metadata during this ticket.

## Research asset

[Initial metadata and capture-path findings](https://github.com/HISP-Uganda/eregisters/blob/research/medicine-dispensing-metadata/docs/research/2026-12-02-medicine-dispensing-metadata.md) on branch `research/medicine-dispensing-metadata` (commit `e7978bd`). The live dispensing unit field and option set remain unverified because the first-party DHIS2 endpoints require sign-in; the admin-selected metadata design removes the need to hard-code those identifiers.

## Progress (2026-12-02)

The current workspace has no connected authenticated browser session. Both first-party metadata endpoints redirect to sign-in, so the exact current dispensing unit data element and option set could not be verified. Do not infer those identifiers from the trimmed fixture.

## Answer

The app's synced metadata includes `dataElements`, each with an optional `optionSet` containing `id`, `name`, and options with `code` and `name` (`src/schemas.ts`, `DataElementSchema` and `OptionSetSchema`). `useMetadata()` exposes both `dataElements` and `optionSets` to the admin and capture screens (`src/hooks/useMetadata.ts`). Each program stage lists its data elements, allowing the selector to constrain the target to fields in Medicines and Supplies (`src/screens/program-stage-capture/stage.ts`, `stageDataElementIds`). The administrator can therefore select the two option sets and target data element without fixed field IDs. The source medicine data element may need its own selector if more than one stage field uses the medicine option set; that is a design choice for [Prototype unit-first medicine assignment for a large catalog](02-prototype-unit-first-admin-mapping.md).

Medicines and Supplies is stage `DA0Yt3V16AN`, currently entered in modal mode (`src/screens/main-event-capture/visit-tabs.tsx`). Its form renders stage fields through `ProgramStageForm` and `DataElementRenderer`; `FIELD_CHANGED` reevaluates program rules, and modal save writes values to the local event collection (`src/components/program-stage-form.tsx`, `src/screens/program-stage-capture/stage-event-modal.tsx`, `src/screens/program-stage-capture/actions.ts`). The [research asset](https://github.com/HISP-Uganda/eregisters/blob/research/medicine-dispensing-metadata/docs/research/2026-12-02-medicine-dispensing-metadata.md) records the earlier fixture evidence and alternate capture modes. Current live field identifiers remain unverified due to sign-in, but are no longer prerequisites for this configurable feature. Later design must validate that the selected fields belong to the stage, use compatible option sets, and do not conflict with a program-rule assignment.
