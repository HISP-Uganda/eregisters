Title: Decide when occurredAt fills configured date fields
Type: grilling
Status: resolved
Blocked by: 01, 02

## Question

Define which date data elements can receive an automatic `occurredAt` value, when a blank field is filled, whether a later event-date change updates an earlier automatic value, how manual edits are protected, and whether DATETIME fields are eligible when `occurredAt` has no time. Keep the setting separate from date validation reference.

## Answer

The user accepted the recommended behavior: a separate administration setting selects DATE fields only. A configured field receives the event's `occurredAt` day if it is blank when the form opens or the event date changes. Existing values, including a clinician edit or an earlier automatic value, are preserved. DATETIME fields are excluded because the event date may have no time. The setting is stored in shared `ui-config` and cached offline.

Implemented through the event form machine so the fill reaches the visible form, program rules, and persistence. Verified with focused utility and machine tests, the full Vitest suite (798 tests), production build, and `git diff --check`. The standalone TypeScript check still reports unrelated uncommitted HMIS and growth-table errors, but none in this feature's files.
