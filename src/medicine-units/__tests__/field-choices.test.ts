import { describe, expect, it } from "vitest";
import { stageFieldChoices } from "../field-choices";

describe("medicine unit administration field choices", () => {
    const stage = {
        programStageDataElements: [
            { dataElement: { id: "medicine-de" } },
            { dataElement: { id: "unit-de" } },
        ],
    };
    const dataElements = new Map([
        ["medicine-de", { id: "medicine-de", name: "Medicine", formName: "Prescribed medicine", optionSet: { id: "medicine-set" } }],
        ["unit-de", { id: "unit-de", name: "Dispensing unit", formName: "", optionSet: { id: "unit-set" } }],
    ]);

    it("shows every stage field, with matching option sets first", () => {
        expect(stageFieldChoices(stage, dataElements, "medicine-set")).toEqual([
            { value: "medicine-de", label: "Prescribed medicine" },
            { value: "unit-de", label: "Dispensing unit (option set: unit-set)" },
        ]);
        expect(stageFieldChoices(stage, dataElements, "unit-set")).toEqual([
            { value: "unit-de", label: "Dispensing unit" },
            { value: "medicine-de", label: "Prescribed medicine (option set: medicine-set)" },
        ]);
    });

    it("keeps stage field IDs visible when a metadata row or chosen set is missing", () => {
        const stale = new Map(dataElements);
        stale.delete("unit-de");
        expect(stageFieldChoices(stage, stale, "different-set")).toEqual([
            { value: "medicine-de", label: "Prescribed medicine (option set: medicine-set)" },
            { value: "unit-de", label: "unit-de (metadata unavailable)" },
        ]);
    });
});
