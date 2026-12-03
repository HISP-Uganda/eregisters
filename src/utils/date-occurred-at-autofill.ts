import dayjs from "dayjs";

type Field = { valueType: string };

/** Ignore stale ids and non-date fields, including DATETIME fields without a time to copy. */
export function eligibleDateAutofillIds(
    configured: readonly string[] | undefined,
    eventFields: ReadonlySet<string>,
    dataElements: ReadonlyMap<string, Field>,
): string[] {
    return [...new Set(configured ?? [])].filter((id) =>
        id !== "occurredAt" && eventFields.has(id) && dataElements.get(id)?.valueType === "DATE",
    );
}

/** Fill blanks only; a clinician's value and an earlier fill are both preserved. */
export function dateAutofillPatch(
    values: Record<string, unknown>,
    fieldIds: readonly string[],
): Record<string, string> {
    const occurredAt = values.occurredAt;
    if ((typeof occurredAt !== "string" || !occurredAt.trim()) && !dayjs.isDayjs(occurredAt)) return {};
    const date = dayjs(occurredAt);
    if (!date.isValid()) return {};
    const patch: Record<string, string> = {};
    for (const id of fieldIds) {
        if (id !== "occurredAt" && (values[id] === undefined || values[id] === null || values[id] === "")) {
            patch[id] = date.format("YYYY-MM-DD");
        }
    }
    return patch;
}
