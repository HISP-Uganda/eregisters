import dayjs from "dayjs";
import { describe, expect, it } from "vitest";
import { dateDataElementChoices, isDateDisabled } from "../date-validation-reference";

const today = dayjs("2026-12-03");
const visitDate = "2026-06-10";

describe("date data element validation reference", () => {
    it("offers date fields from full data element metadata", () => {
        const dataElements = new Map([
            ["visit-date", { id: "visit-date", name: "Visit date", formName: "Visit date", valueType: "DATE" }],
            ["follow-up", { id: "follow-up", name: "Follow-up date", formName: "", valueType: "DATETIME" }],
            ["diagnosis", { id: "diagnosis", name: "Diagnosis", formName: "Diagnosis", valueType: "TEXT" }],
        ]);
        expect(dateDataElementChoices(dataElements)).toEqual([
            { value: "follow-up", label: "Follow-up date (follow-up)" },
            { value: "visit-date", label: "Visit date (visit-date)" },
        ]);
    });

    it("uses today for fields without an override", () => {
        expect(isDateDisabled(dayjs("2026-07-01"), true, false, visitDate, today)).toBe(true);
        expect(isDateDisabled(dayjs("2026-07-01"), false, false, visitDate, today)).toBe(false);
    });

    it("allows a backlog future date after the visit but before today", () => {
        expect(isDateDisabled(dayjs("2026-07-01"), true, true, visitDate, today)).toBe(false);
        expect(isDateDisabled(dayjs("2026-06-09"), true, true, visitDate, today)).toBe(true);
        expect(isDateDisabled(dayjs("2026-06-10"), true, true, visitDate, today)).toBe(false);
    });

    it("uses the visit date as the maximum for non-future fields", () => {
        expect(isDateDisabled(dayjs("2026-07-01"), false, true, visitDate, today)).toBe(true);
        expect(isDateDisabled(dayjs("2026-06-09"), false, true, visitDate, today)).toBe(false);
    });

    it("falls back to today when the visit date is absent or invalid", () => {
        expect(isDateDisabled(dayjs("2026-07-01"), true, true, undefined, today)).toBe(true);
        expect(isDateDisabled(dayjs("2026-07-01"), true, true, "invalid", today)).toBe(true);
    });
});
