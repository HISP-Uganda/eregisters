import { describe, expect, it } from "vitest";
import { assignMedicines, validateMedicineUnitConfig, type MedicineUnitConfig } from "../config";

const stage = {
    id: "stage",
    programStageDataElements: [
        { dataElement: { id: "medicine" } },
        { dataElement: { id: "unit" } },
    ],
} as never;
const dataElements = new Map([
    ["medicine", { id: "medicine", optionSet: { id: "medicine-set" } }],
    ["unit", { id: "unit", optionSet: { id: "unit-set" } }],
]) as never;
const optionSets = new Map([
    ["medicine-set", [{ code: "m1" }, { code: "m2" }]],
    ["unit-set", [{ code: "tablet" }, { code: "bottle" }]],
]) as never;
const config: MedicineUnitConfig = {
    revision: "r1",
    programStageId: "stage",
    medicineOptionSetId: "medicine-set",
    medicineDataElementId: "medicine",
    unitOptionSetId: "unit-set",
    unitDataElementId: "unit",
    defaultUnitCode: "tablet",
    assignments: { m1: "bottle" },
};

describe("medicine unit administration config", () => {
    it("accepts selected stage fields and option codes, and moves a medicine between units", () => {
        expect(validateMedicineUnitConfig(config, stage, dataElements, optionSets)).toEqual([]);
        expect(assignMedicines(config, ["m1", "m2"], "tablet").assignments).toEqual({ m1: "tablet", m2: "tablet" });
    });

    it("reports removed metadata and invalid assignments instead of silently discarding them", () => {
        expect(validateMedicineUnitConfig({ ...config, defaultUnitCode: "missing", assignments: { m1: "missing", removed: "tablet" } }, stage, dataElements, optionSets)).toEqual(expect.arrayContaining([
            expect.stringContaining("default"),
            expect.stringContaining("missing"),
            expect.stringContaining("removed"),
        ]));
        expect(validateMedicineUnitConfig({ ...config, unitDataElementId: "medicine" }, stage, dataElements, optionSets).length).toBeGreaterThan(0);
    });
});
