Title: Fill configured dates when program rules reveal them
Type: task
Status: resolved
Blocked by: 03

## Question

When a configured DATE field starts hidden and a program rule later reveals it, fill it from the event's `occurredAt` if it is blank. Keep hidden fields empty and preserve entered dates.

## Answer

The event form machine now retains the configured DATE field IDs and compares the rule-hidden fields before and after each field change. A newly visible, blank configured date receives `occurredAt` and goes through rule evaluation and event persistence. Fields still hidden remain empty; a clinician-cleared visible field is not immediately refilled. A regression test covers a hidden field becoming visible while another configured field fills at form open. The full Vitest suite passes (799 tests), the production build succeeds, and `git diff --check` is clean. Standalone TypeScript remains blocked by unrelated uncommitted HMIS and growth-table errors.
