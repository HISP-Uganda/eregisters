Label: wayfinder:map
Tracker: local-markdown

# Configure date validation against the visit date

## Destination

An administrator can choose date data elements whose existing future/past date constraint uses the containing event's `occurredAt` instead of the current day, and separately choose DATE fields that receive the event date when blank. The settings are shared and cached offline; backlog visits can capture dates relative to their event date. The change is built and verified.

## Notes

- This map carries execution for the requested change.
- Keep DHIS2 `allowFutureDate` polarity: future date fields reject dates before the reference, other date fields reject dates after it.
- Existing data elements continue using today unless an administrator selects them.
- Date and datetime data elements in program stages are eligible. Tracker attributes and the visit date itself are outside this setting.
- If `occurredAt` is absent or invalid, use today until the event date is available.
- The auto-fill setting is separate from date validation: selected DATE fields fill only while blank, and existing values stay untouched.
- Do not disturb unrelated uncommitted changes in the working tree.

## Decisions so far

- [Configure stage date fields to validate against occurredAt](issues/01-configure-date-reference.md): an admin selects DATE and DATETIME fields that compare with their event date; other fields and missing dates use today, with the existing future/past direction.
- [Populate the date data element dropdown from full metadata](issues/02-populate-date-data-elements.md): dropdown choices now use the full data-element catalog, because stage references contain IDs only.
- [Decide when occurredAt fills configured date fields](issues/03-decide-occurred-at-auto-fill.md): the user chose blank-only DATE auto-fill on form open or event-date change, preserving any existing value; the setting and event-form behavior are implemented.
- [Fill configured dates when program rules reveal them](issues/04-fill-dates-on-unhide.md): a configured blank DATE field now receives the event date when a rule changes it from hidden to visible.

## Not yet specified

- Nothing currently.

## Out of scope

- Changing DHIS2 metadata's `allowFutureDate` setting.
- Changing registration and visit-date validation.
