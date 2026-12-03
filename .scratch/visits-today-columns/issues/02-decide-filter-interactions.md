Type: grilling
Status: resolved
Blocked by: 01

# Decide how Visits Today column filters behave

## Question

Should staff filter only the displayed Visits Today columns, or also hidden fields? Should filters be temporary or persisted? For option-set fields, should a dropdown show all configured options or only values currently present in today's rows? How should multiple filters combine, and what should happen to the result count and default sort?

A practical default is temporary filters on displayed fields; all option-set choices shown by their names, matched by stored code; multiple filters combined with AND; a visible filtered count; and oldest Last Visit first until staff explicitly sort a column.

## Answer

The user approved the recommendations. Staff filter only displayed Visits Today columns; filters reset when leaving the list or reloading. Option-set filters show searchable option names from metadata and match stored option IDs or codes. Text filters use case-insensitive contains matching. Filters combine with AND. The header shows filtered and total counts, and filtering preserves the existing row order.
