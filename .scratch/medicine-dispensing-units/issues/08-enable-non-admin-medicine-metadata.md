Title: Enable medicine metadata for non-admin users
Type: task
Status: claimed
Blocked by: 05, 06

## Question

Why does a non-admin login fail to receive the medicine dispensing configuration or medicine option metadata? Reproduce the role-dependent pull failure, correct the application-owned access or sync path where possible, and verify that a field user can read the shared mapping and medicine options while only administrators can edit the mapping. Record any DHIS2 instance permission changes that require an authenticated administrator.

## Progress

Reproduced an app-owned role-dependent failure: the option metadata pull requested both `/options` and `/optionSets`; if DHIS2 returned an option while omitting its parent set from the separate name list, the code threw and aborted the metadata pull. A denied `/optionSets` request also aborted it. The pull now requests options with `optionSet[id,name]`, uses the set ID when the name is unavailable, and no longer requires permission to list all option sets. Two focused tests demonstrate the former failures; 34 related tests, TypeScript, and the production build pass.

Live verification remains. Unauthenticated requests to the target `/api/options` redirect to login. If DHIS2 denies `/options` itself for the field user, an instance administrator must grant read access to the relevant option set/options; the app cannot bypass that permission. Need an authenticated non-admin browser tab or the failed request/status to confirm that condition and verify the saved mapping key's read access.
