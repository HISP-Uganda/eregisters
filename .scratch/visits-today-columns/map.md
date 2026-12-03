Label: wayfinder:map
Tracker: local-markdown

# Configure Visits Today columns and filters

## Destination

An administrator can choose and order the tracker attributes and visit data elements shown in Visits Today. Staff can filter that list by its displayed fields, using an option dropdown for fields backed by a DHIS2 option set. The configuration is shared, available offline, and the feature is built and verified.

## Notes

- This map carries execution because the user asked to add the functionality.
- Visits Today counts clients with a main-stage visit dated today, one row per client. Preserve the current row-click behavior that opens the selected visit and the current oldest-Last-Visit-first default order.
- Use the existing shared UI configuration in the DHIS2 data store and its local cache. Non-admin staff must be able to read the saved configuration offline.
- Keep the current list columns until an administrator saves a Visits Today selection, unless the user chooses a different default.
- Do not disturb unrelated uncommitted work in the repository.

## Decisions so far

- [Decide which record supplies Visits Today fields](issues/01-decide-visit-field-sources.md): main-stage data elements use the visit opened by row click; default columns persist until configured, and Last Visit can be hidden.
- [Decide how Visits Today column filters behave](issues/02-decide-filter-interactions.md): displayed-field filters are temporary, combine with AND, and option-set fields use searchable choices matched to stored IDs or codes.
- [Build and verify Visits Today columns and filters](issues/03-build-and-verify-columns-and-filters.md): shared admin selection, offline rendering, option-aware filters, tests, and build are in place.
- [Place Visits Today filters on column headers](issues/04-place-filters-on-column-headers.md): staff use each displayed column's filter menu; the separate search row is removed.
- [Order Visits Today header controls](issues/05-order-header-controls.md): the sort arrows appear before the column name, with the filter trigger at the right.
- [Select multiple options in Visits Today filters](issues/06-select-multiple-option-filters.md): option selections combine within a column while filters across columns still narrow together.

## Not yet specified

- Nothing currently.

## Out of scope

- Changing columns or filters for Total Clients, Registered Today, or ordinary search results.
- Changing which clients count as having visited today or how the visit opens.
