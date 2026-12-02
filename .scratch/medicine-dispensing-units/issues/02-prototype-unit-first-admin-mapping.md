Title: Prototype unit-first medicine assignment for a large catalog
Type: prototype
Status: resolved

## Question

What should the administration interaction look like when there are about 26 dispensing units and more than 2,000 medicines? Make a rough, usable prototype for selecting the medicine and unit option sets, the target dispensing unit data element, and (if needed to avoid ambiguity) the source medicine data element; then choosing a default unit, searching and bulk assigning medicine exceptions, seeing which inherit the default, and moving or removing explicit assignments. Review it with the user and settle the interaction before building the actual screen.

## Prototype asset

[Three interactive admin layouts](https://github.com/HISP-Uganda/eregisters/blob/prototype/medicine-unit-admin/src/routes/admin.medicine-units.prototype.html) on throwaway branch `prototype/medicine-unit-admin` (commit `74e6a1c`). From that worktree, run `pnpm prototype:medicine-units` and open `http://127.0.0.1:8765/admin.medicine-units.prototype.html?variant=A`; switch between A, B, and C with the bottom arrows. The prototype has 2,080 sample medicines and 26 units, in-memory assignments, a default unit, four metadata selectors, and a visible configuration state. It does not save to DHIS2.

## Answer

The user chose **A: Unit sidebar**, the recommended layout. The screen has selectors for the medicine option set, **medicine data element**, dispensing unit option set, and dispensing unit target data element; a default unit selector; a sidebar of units with explicit-assignment counts; and a searchable medicine catalog with selection, bulk assignment to the active unit, and removal of assignments. Assigning a medicine to a different unit moves it. Unassigned medicines inherit the default, if set. The user explicitly chose the medicine data element selector so two fields sharing an option set cannot make the trigger ambiguous.

The approved prototype remains on the throwaway branch linked above. The production screen should reimplement the chosen interaction using live metadata and durable settings; the prototype uses sample data and in-memory state only.
