Title: Build dispensing unit auto-fill in visit capture
Type: task
Status: resolved
Blocked by: 03, 04, 05

## Question

Build the agreed behavior so selecting or changing a medicine in the configured source field fills the configured dispensing unit data element from its explicit assignment or the default unit in the active Medicines and Supplies modal, including offline entry. Preserve manual selection when neither exists and per-record override behavior, and verify saved data and program-rule interaction.

Apply the decision in [Decide dispensing unit auto-fill behavior](04-decide-auto-fill-behavior.md): replace or clear the unit on a clinician medicine change, including after a manual override; do not backfill on open or config refresh; use the last good offline mapping; let DHIS2 assignments, hidden fields, and option filtering take precedence. Keep invalid configurations inert.

## Resolution

The active Medicines and Supplies modal validates the current cached mapping against current stage metadata and sends it with clinician field changes. The event form machine changes the target unit only when the configured source medicine field changes, using an explicit assignment before the default and clearing an old unit when the medicine is cleared or has no unit. It updates the form before program-rule evaluation and persistence. Rule assignment and field hiding remain authoritative; an option excluded by program rules is cleared before save. Opening a record or receiving a config update does not trigger a fill.

Focused tests cover explicit/default selection, overrides, clearing, stale configuration, hidden options, program-rule assignments and hidden fields, and persisted form values. The final end-to-end ticket remains responsible for authenticated DHIS2 and browser verification.
