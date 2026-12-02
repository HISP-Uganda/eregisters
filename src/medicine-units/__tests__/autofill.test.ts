import { describe, expect, it } from "vitest";
import type { MedicineUnitConfig } from "../config";
import { buildMedicineUnitRuntime, medicineUnitPatch, unitAllowedByRules } from "../autofill";
import { createEmptyProgramRuleResult } from "@/program-rules/rule-results";

const stage = {
    id: "DA0Yt3V16AN",
    programStageDataElements: [
        { dataElement: { id: "medicine" } },
        { dataElement: { id: "unit" } },
    ],
} as never;
const dataElements = new Map([
    ["medicine", { id: "medicine", optionSet: { id: "medicines" } }],
    ["unit", { id: "unit", optionSet: { id: "units" } }],
]) as never;
const optionSets: Map<string, Array<{ id: string; code: string; sortOrder?: number }>> = new Map([
    ["medicines", [{ id: "m1-id", code: "m1", sortOrder: 1 }, { id: "m2-id", code: "m2", sortOrder: 2 }]],
    ["units", [{ id: "tablet-id", code: "tablet", sortOrder: 1 }, { id: "bottle-id", code: "bottle", sortOrder: 2 }]],
]);
const config: MedicineUnitConfig = {
    revision: "r1", programStageId: "DA0Yt3V16AN",
    medicineOptionSetId: "medicines", medicineDataElementId: "medicine",
    unitOptionSetId: "units", unitDataElementId: "unit",
    defaultUnitCode: "tablet", assignments: { m1: "bottle" },
};

describe("medicine unit auto-fill", () => {
    const runtime = buildMedicineUnitRuntime(config, stage, dataElements, optionSets, new Map());

    it("uses an explicit unit before the default and replaces an earlier override", () => {
        expect(medicineUnitPatch(runtime, "medicine", "m1")).toEqual({ unit: "bottle" });
        expect(medicineUnitPatch(runtime, "medicine", "m2")).toEqual({ unit: "tablet" });
    });

    it("clears the previous unit when medicine clears or has no configured unit", () => {
        expect(medicineUnitPatch(runtime, "medicine", undefined)).toEqual({ unit: undefined });
        const noDefault = buildMedicineUnitRuntime({ ...config, defaultUnitCode: undefined }, stage, dataElements, optionSets, new Map());
        expect(medicineUnitPatch(noDefault, "medicine", "m2")).toEqual({ unit: undefined });
        expect(medicineUnitPatch(runtime, "unit", "tablet")).toBeNull();
    });

    it("leaves the form inert when configuration references stale metadata", () => {
        const invalid = buildMedicineUnitRuntime({ ...config, unitDataElementId: "removed" }, stage, dataElements, optionSets, new Map());
        expect(invalid).toBeUndefined();
        expect(medicineUnitPatch(invalid, "medicine", "m1")).toBeNull();
    });


    it("rejects a rule-hidden candidate option before persistence", () => {
        const rules = { ...createEmptyProgramRuleResult(), hiddenOptions: { unit: ["bottle-id"] } };
        expect(unitAllowedByRules(runtime, "bottle", rules)).toBe(false);
        expect(unitAllowedByRules(runtime, "tablet", rules)).toBe(true);
    });

    it("does not treat an inherited object property as an explicit medicine assignment", () => {
        const specialSets = new Map(optionSets);
        specialSets.set("medicines", [...optionSets.get("medicines")!, { id: "special-id", code: "__proto__" }]);
        const special = buildMedicineUnitRuntime(config, stage, dataElements, specialSets, new Map());
        expect(medicineUnitPatch(special, "medicine", "__proto__")).toEqual({ unit: "tablet" });
    });
});
