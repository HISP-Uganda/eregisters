Title: Decide dispensing unit auto-fill behavior
Type: grilling
Status: resolved
Blocked by: 01

## Question

When a medicine changes in the admin-configured source field of a new or existing Medicines and Supplies record, when should its explicit or default unit replace, retain, or clear the admin-configured target field? Settle the behavior for changing medicines after a clinician override, clearing a medicine, no default or explicit assignment, stale offline settings, mismatched or removed option sets, and any program-rule assignment to the same field. The accepted baseline is explicit assignment first, default second, otherwise manual selection; clinicians may override the result for one visit.

## Investigation

The active Medicines and Supplies capture uses `ProgramStageForm` in a modal (`src/screens/main-event-capture/visit-tabs.tsx`). Its field callback sends `FIELD_CHANGED` with the whole form value object (`src/components/program-stage-form.tsx`). The event form machine reevaluates program rules and writes local event values on field changes (`src/machines/event-form.ts`). A rule assignment sets the form value and disables its field; a rule hiding a field clears its value (`src/machines/common.ts`, `src/components/data-element-renderer.tsx`). The agreed behavior must run before those rules and let their results win. Existing records load their stored values into the form when opened.

## Answer

The user accepted all three recommended behaviors.

- **Only a clinician change to the configured medicine field triggers a unit change.** For the newly selected medicine, use its explicit unit assignment first, then the configured default. Replace the current target value even if the clinician manually overrode the previous medicine's unit; that override belongs to the previous selection. The clinician may change the newly filled unit afterward for this record. If the new medicine has no explicit assignment and no default, clear the old unit and leave the field available for manual selection. Clearing the medicine also clears the unit, including a manually chosen value.
- **Do not recalculate on open or config refresh.** Loading a new or existing record, receiving an updated admin setting, or syncing after offline use must not rewrite a saved unit or a currently open form. Existing records are not backfilled. If the clinician changes the medicine after a refresh, use the currently available valid mapping. Offline edits use the last good locally cached mapping from [Decide mapping storage and lifecycle](03-decide-mapping-storage-and-lifecycle.md).
- **Program rules take precedence.** Apply the candidate unit as part of the medicine field change before evaluating DHIS2 rules. If a rule assigns the target field, its assignment wins and the field remains disabled as it is today. If a rule hides the field, its existing clearing behavior wins. If rule option filtering excludes the candidate unit, do not write an invalid option code; clear the old unit and leave any permitted manual choice to the clinician. The admin screen warns when a program rule can assign or hide the selected target field, explaining that automatic fill and clinician override may be unavailable in those cases.
- **Invalid configuration is inert.** If the selected source or target field, option set, or unit code is no longer valid in current metadata, do not apply auto-fill or mutate an existing unit merely because the configuration refreshed. The admin screen shows the missing reference for repair, as decided in [Decide mapping storage and lifecycle](03-decide-mapping-storage-and-lifecycle.md).

The current user path is the Medicines and Supplies modal. The stage's dormant inline capture modes are outside this feature until they are enabled.
