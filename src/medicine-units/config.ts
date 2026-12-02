import type { DataElement, ProgramStage } from "@/schemas";

/** Shared, sparse configuration: event values use option codes, metadata uses IDs. */
export type MedicineUnitConfig = {
    revision: string;
    programStageId: string;
    medicineOptionSetId: string;
    medicineDataElementId: string;
    unitOptionSetId: string;
    unitDataElementId: string;
    defaultUnitCode?: string;
    assignments: Record<string, string>;
};

export const emptyMedicineUnitConfig: MedicineUnitConfig = {
    revision: "",
    programStageId: "",
    medicineOptionSetId: "",
    medicineDataElementId: "",
    unitOptionSetId: "",
    unitDataElementId: "",
    assignments: {},
};

type OptionRows = Map<string, Array<{ code: string }>>;

/** Validate saved references against current metadata before an admin save. */
export function validateMedicineUnitConfig(
    config: MedicineUnitConfig,
    stage: Pick<ProgramStage, "id" | "programStageDataElements">,
    dataElements: Map<string, DataElement>,
    optionSets: OptionRows,
): string[] {
    const errors: string[] = [];
    const stageFields = new Set(stage.programStageDataElements.map(({ dataElement }) => dataElement.id));
    if (config.programStageId !== stage.id) errors.push("The selected program stage is missing or changed.");
    if (!config.medicineOptionSetId || !optionSets.has(config.medicineOptionSetId)) errors.push(`Medicine option set ${config.medicineOptionSetId || "(none)"} is missing.`);
    if (!config.unitOptionSetId || !optionSets.has(config.unitOptionSetId)) errors.push(`Dispensing unit option set ${config.unitOptionSetId || "(none)"} is missing.`);
    if (config.medicineOptionSetId === config.unitOptionSetId && config.medicineOptionSetId) errors.push("Medicine and dispensing unit option sets must differ.");
    const checkField = (id: string, setId: string, label: string) => {
        const field = dataElements.get(id);
        if (!id || !field || !stageFields.has(id)) errors.push(`${label} data element ${id || "(none)"} is missing from Medicines and Supplies.`);
        else if (field.optionSet?.id !== setId) errors.push(`${label} data element ${id} does not use the selected option set.`);
    };
    checkField(config.medicineDataElementId, config.medicineOptionSetId, "Medicine");
    checkField(config.unitDataElementId, config.unitOptionSetId, "Dispensing unit");
    if (config.medicineDataElementId === config.unitDataElementId && config.medicineDataElementId) errors.push("Medicine and dispensing unit data elements must differ.");
    const medicines = new Set(optionSets.get(config.medicineOptionSetId)?.map(({ code }) => code));
    const units = new Set(optionSets.get(config.unitOptionSetId)?.map(({ code }) => code));
    if (config.defaultUnitCode && !units.has(config.defaultUnitCode)) errors.push(`The default dispensing unit ${config.defaultUnitCode} is missing.`);
    for (const [medicine, unit] of Object.entries(config.assignments)) {
        if (!medicines.has(medicine)) errors.push(`Medicine option ${medicine} is missing.`);
        if (!units.has(unit)) errors.push(`Dispensing unit option ${unit} for ${medicine} is missing.`);
    }
    return errors;
}

/** Assigning elsewhere moves a medicine because each code has one value. */
export function assignMedicines(config: MedicineUnitConfig, medicineCodes: string[], unitCode: string): MedicineUnitConfig {
    const assignments = { ...config.assignments };
    for (const code of medicineCodes) Object.defineProperty(assignments, code, { value: unitCode, enumerable: true, writable: true, configurable: true });
    return { ...config, assignments };
}

export function removeMedicineAssignments(config: MedicineUnitConfig, medicineCodes: string[]): MedicineUnitConfig {
    const assignments = { ...config.assignments };
    for (const code of medicineCodes) delete assignments[code];
    return { ...config, assignments };
}
