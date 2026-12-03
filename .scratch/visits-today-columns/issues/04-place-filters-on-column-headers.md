Type: task
Status: resolved
Blocked by: 03

# Place Visits Today filters on column headers

## Question

Move the Visits Today search controls from the separate row into each table column header, following the line list table's filter pattern.

## Answer

Each selected Visits Today column now has its own table-header filter. Option-set fields use Ant Design's searchable option menu; other fields use a text search dropdown with Apply and Reset. The separate filter row is removed. The same temporary filter state and combined filtering remain in place.

The full Vitest suite passed (803 tests), the production build passed, and client-search Ant Design lint reported no issues.
