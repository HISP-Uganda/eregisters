import type { MedicineUnitConfig } from "./config";

type GroupedMedicineUnitConfig = Omit<MedicineUnitConfig, "assignments"> & {
    medicinesByUnit: Record<string, string[]>;
};

/** Data Store payload: repeat a unit code once per exception group. */
export function toStoredMedicineUnitConfig(config: MedicineUnitConfig): GroupedMedicineUnitConfig {
    const { assignments, ...rest } = config;
    const medicinesByUnit: Record<string, string[]> = {};
    for (const [medicine, unit] of Object.entries(assignments).sort(([a], [b]) => a.localeCompare(b))) {
        if (!Object.hasOwn(medicinesByUnit, unit)) {
            Object.defineProperty(medicinesByUnit, unit, { value: [], enumerable: true, writable: true, configurable: true });
        }
        medicinesByUnit[unit].push(medicine);
    }
    return { ...rest, medicinesByUnit };
}

/** Accept the previous per-medicine payload until an admin saves it in the new format. */
export function fromStoredMedicineUnitConfig(stored: MedicineUnitConfig | GroupedMedicineUnitConfig): MedicineUnitConfig {
    if ("assignments" in stored) return stored;
    const { medicinesByUnit, ...rest } = stored;
    if (!medicinesByUnit || typeof medicinesByUnit !== "object" || Array.isArray(medicinesByUnit)) {
        throw new Error("Invalid medicine dispensing unit mapping");
    }
    const assignments: Record<string, string> = {};
    for (const [unit, medicines] of Object.entries(medicinesByUnit)) {
        if (!Array.isArray(medicines)) throw new Error("Invalid medicine dispensing unit group");
        for (const medicine of medicines) {
            if (typeof medicine !== "string" || Object.hasOwn(assignments, medicine)) {
                throw new Error("Duplicate or invalid medicine dispensing unit assignment");
            }
            Object.defineProperty(assignments, medicine, { value: unit, enumerable: true, writable: true, configurable: true });
        }
    }
    return { ...rest, assignments };
}
