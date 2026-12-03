Type: task
Status: resolved
Blocked by: 01, 02

# Build and verify Visits Today columns and filters

## Question

Implement the agreed shared admin setting, offline list rendering, filter controls, and verification. Preserve the existing row-click target and default ordering.

## Answer

Added ordered Visits Today column keys to shared UI configuration; an admin can select and reorder program attributes, main-stage data elements, and built-in columns in App Settings. The table reads values from each row's selected visit, uses option names for option-set display, and offers column filters. The setting follows the existing DHIS2 data-store and local-cache flow. Full Vitest suite passed (803 tests after the header-filter follow-up), the production build passed, and Ant Design lint reported no issues in the client-search files. Full TypeScript checking remains blocked by pre-existing HMIS and z-score worktree errors unrelated to this change.
