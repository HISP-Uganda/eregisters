import dayjs, { type Dayjs } from "dayjs";

type DateField = { id: string; name: string; formName?: string; valueType: string };

/** The full data-element catalog carries valueType; stage references carry only IDs. */
export function dateDataElementChoices(
    dataElements: ReadonlyMap<string, DateField>,
): Array<{ value: string; label: string }> {
    return [...dataElements.values()]
        .filter(({ valueType }) => valueType === "DATE" || valueType === "DATETIME")
        .map(({ id, name, formName }) => ({ value: id, label: `${formName || name} (${id})` }))
        .sort((a, b) => a.label.localeCompare(b.label));
}

/** Preserve a stage field's future/past constraint while changing its reference day. */
export function isDateDisabled(
    date: Dayjs,
    allowFutureDate: boolean | undefined,
    useOccurredAt: boolean,
    occurredAt: unknown,
    today: Dayjs = dayjs(),
): boolean {
    const visitDate = useOccurredAt &&
        ((typeof occurredAt === "string" && occurredAt.trim()) || dayjs.isDayjs(occurredAt))
        ? dayjs(occurredAt)
        : undefined;
    const reference = visitDate?.isValid() ? visitDate : today;
    return allowFutureDate
        ? date.isBefore(reference, "day")
        : date.isAfter(reference, "day");
}
