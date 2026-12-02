import { describe, expect, it } from "vitest";
import { emptyMedicineUnitConfig } from "../config";
import { fromStoredMedicineUnitConfig, toStoredMedicineUnitConfig } from "../storage";

describe("medicine dispensing unit storage", () => {
    const config = {
        ...emptyMedicineUnitConfig,
        revision: "r1",
        defaultUnitCode: "tablet",
        assignments: { m2: "bottle", m1: "bottle", m3: "syrup" },
    };

    it("stores only medicine arrays under their unit code and round-trips", () => {
        const stored = toStoredMedicineUnitConfig(config);
        expect(stored).not.toHaveProperty("assignments");
        expect(stored.medicinesByUnit).toEqual({ bottle: ["m1", "m2"], syrup: ["m3"] });
        expect(fromStoredMedicineUnitConfig(stored)).toEqual(config);
    });

    it("reads the existing per-medicine format", () => {
        expect(fromStoredMedicineUnitConfig(config)).toEqual(config);
    });

    it("rejects a medicine listed under multiple units", () => {
        const { assignments: _assignments, ...base } = emptyMedicineUnitConfig;
        expect(() => fromStoredMedicineUnitConfig({
            ...base,
            medicinesByUnit: { bottle: ["m1"], syrup: ["m1"] },
        })).toThrow("Duplicate");
    });
});
