# eRegisters

The application tracks local program records and presents them in analytics views.

## Language

**Line list selection**:
The program, stage, period, visible columns, column filters, and sort chosen for a line list. It describes a view without containing its matching records.

**Saved list**:
A named line list selection that a user can reopen later. _Avoid_: Saved result.

**Return snapshot**:
An unnamed line list selection carried through a visit to a record and back to analytics. _Avoid_: Saved list.

**Visit**:
A client's attendance at the facility, recorded on the program's main stage. Its **Visit Date** is the day the client attended, not the day it was entered.

**Last Visit**:
When the client's most recently created visit known on this device was entered. A visit entered today for an earlier day makes today the Last Visit.

**Visits Today**:
The facility's clients with a visit whose Visit Date is today. Counts clients, not visits. _Avoid_: Today's visits (as a visit count).

**Visits Today column selection**:
The administrator's ordered choice of client attributes, main-visit data elements, and built-in fields shown for each client in Visits Today. A data element's value comes from the visit opened by that row.

**Registered Today**:
The facility's clients registered today.

**Medicine-to-dispensing-unit mapping**:
An administrator's explicit assignment of a medicine option to at most one dispensing unit option. Medicines without an explicit assignment use the configured default dispensing unit, if any.

**Default dispensing unit**:
The dispensing unit option used for a medicine without an explicit medicine-to-dispensing-unit mapping. An administrator may leave the default unset.

**Dispensing unit**:
The option selected in a Medicines and Supplies record to describe the unit in which its medicine is dispensed. A clinician may choose or override it for that record.

**Date validation reference**:
The day against which a date data element's allowed past or future dates are checked. It is today unless an administrator chooses the containing event's date for that field.

**Event-date auto-fill**:
The event's date copied into a configured date data element when that field is blank and visible, including when a hidden field becomes visible. An entered date stays in place.

**Report verification**:
Confirming an HMIS report for a period once the period has ended, which submits its values and marks it complete in DHIS2. It can be re-submitted or revoked.

**Verifier role**:
A DHIS2 user role an administrator allows to verify reports. With none chosen, every user may verify; users with full authority always may.
