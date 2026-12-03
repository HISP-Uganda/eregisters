Title: Populate the date data element dropdown from full metadata
Type: task
Status: resolved
Blocked by: 01

## Question

Fix the empty Administration → App Settings date data element dropdown. Program-stage field references contain only IDs; use the loaded full data-element metadata to populate searchable DATE and DATETIME choices, and verify the options.

## Answer

The dropdown now builds its choices from the loaded `dataElements` map. That metadata contains `valueType`, `name`, and `formName`, so DATE and DATETIME fields appear even though program-stage references contain only IDs. A focused test checks both date types and excludes non-date fields. The full Vitest suite (793 tests), production build, and `git diff --check` pass. Standalone TypeScript still reports errors from unrelated uncommitted HMIS and growth-table edits; it reports none in these files.
