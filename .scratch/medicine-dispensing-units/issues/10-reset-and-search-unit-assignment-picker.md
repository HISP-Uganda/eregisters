Title: Reset and search the dispensing unit assignment picker
Type: task
Status: resolved
Blocked by: 05

## Question

After assigning selected medicines to a dispensing unit, clear the assignment picker so the administrator can assign another batch to that same unit immediately. Make the picker searchable by dispensing unit name. Verify the admin form still builds.

## Answer

The assignment picker remounts after each batch assignment, clearing its selected value and search input so the same unit can be chosen for the next batch. The picker now searches dispensing unit labels. Verified with TypeScript, Ant Design lint, `git diff --check`, and a production build.
