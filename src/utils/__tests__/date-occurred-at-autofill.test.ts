import { describe, expect, it } from "vitest";
import { dateAutofillPatch, eligibleDateAutofillIds } from "../date-occurred-at-autofill";

describe("occurredAt date auto-fill", () => {
    it("fills only blank configured DATE fields with the event day", () => {
        expect(dateAutofillPatch({ occurredAt: "2026-06-10T14:20:00", blank: "", untouched: "2026-06-09" }, ["blank", "untouched"]))
            .toEqual({ blank: "2026-06-10" });
    });

    it("does nothing without a valid explicit event date", () => {
        expect(dateAutofillPatch({ blank: "" }, ["blank"])).toEqual({});
        expect(dateAutofillPatch({ occurredAt: "invalid", blank: "" }, ["blank"])).toEqual({});
    });

    it("accepts only configured DATE elements in the current event", () => {
        const fields = new Map([
            ["date", { valueType: "DATE" }],
            ["datetime", { valueType: "DATETIME" }],
            ["text", { valueType: "TEXT" }],
        ]);
        expect(eligibleDateAutofillIds(["date", "datetime", "text", "stale"], new Set(["date", "datetime", "text"]), fields))
            .toEqual(["date"]);
    });
});
