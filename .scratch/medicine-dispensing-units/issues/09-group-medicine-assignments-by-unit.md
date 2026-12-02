Title: Group saved medicine assignments by dispensing unit
Type: task
Status: resolved
Blocked by: 05, 06

## Question

Change the shared Data Store representation so each dispensing unit code stores a list of medicine option codes. Preserve reading mappings already saved in the medicine-to-unit format, and keep the admin editor, visit auto-fill, and offline cache working. Verify the new Data Store payload and migration behavior with focused tests.

## Answer

The Data Store payload now stores `medicinesByUnit`, an object whose dispensing unit keys each contain only an array of medicine codes. The default unit remains a separate code. Existing `assignments` payloads remain readable and are converted to the grouped form on the next admin save. The editor, visit auto-fill, and offline cache continue using their existing in-memory mapping.

Verified with 32 related tests, 3 storage and sync tests, TypeScript, production build, and `git diff --check`. Live instance save and non-admin synchronization still belong to the end-to-end verification ticket.
