Title: Configure stage date fields to validate against occurredAt
Type: task
Status: resolved

## Question

Add an administration setting for selected stage date data elements to use their event's `occurredAt` as their date limit, with today as the default and fallback. Apply it to visit and child event forms, preserve offline use, and verify both future and past date constraints.

## Answer

Administration → App Settings now has a searchable multi-select for DATE and DATETIME stage data elements. Saved selections live in the shared `ui-config` Data Store key and local metadata cache. Selected fields use their event's `occurredAt` as the calendar boundary; unselected fields and fields without a valid event date use today. The existing `allowFutureDate` polarity stays intact. The visit and child event forms pass their event date to the renderer, including the dormant inline child editor.

Verified with four focused boundary tests, the full Vitest suite (792 passing), production build, and `git diff --check`. The standalone TypeScript command currently reports errors in unrelated, uncommitted HMIS and growth-table changes; it reports none in this change's files. Live DHIS2 admin and backlog entry were not available for browser verification.
