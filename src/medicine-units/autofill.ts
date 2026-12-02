import type { DataElement, ProgramRuleResult, ProgramStage } from "@/schemas";
import { filterRuleOptions } from "@/program-rules/option-filter";
import { validateMedicineUnitConfig, type MedicineUnitConfig } from "./config";

type Option = { id: string; code: string; sortOrder?: number };
type OptionGroups = ReadonlyMap<string, readonly { id: string }[]>;

export type MedicineUnitRuntime = {
    sourceId: string;
    targetId: string;
    defaultUnitCode?: string;
    assignments: Record<string, string>;
    medicineCodes: ReadonlySet<string>;
    unitOptions: readonly Option[];
    optionGroups: OptionGroups;
};

/** Return no runtime for stale metadata, so existing event values stay untouched. */
export function buildMedicineUnitRuntime(
    config: MedicineUnitConfig,
    stage: ProgramStage,
    dataElements: Map<string, DataElement>,
    optionSets: Map<string, Option[]>,
    optionGroups: OptionGroups,
): MedicineUnitRuntime | undefined {
    if (validateMedicineUnitConfig(config, stage, dataElements, optionSets).length) return undefined;
    return {
        sourceId: config.medicineDataElementId,
        targetId: config.unitDataElementId,
        defaultUnitCode: config.defaultUnitCode,
        assignments: config.assignments,
        medicineCodes: new Set(optionSets.get(config.medicineOptionSetId)!.map(({ code }) => code)),
        unitOptions: optionSets.get(config.unitOptionSetId)!,
        optionGroups,
    };
}

/** A clinician source-field change is the sole trigger for this patch. */
export function medicineUnitPatch(
    runtime: MedicineUnitRuntime | undefined,
    changedFieldId: string | undefined,
    value: unknown,
): Record<string, string | undefined> | null {
    if (!runtime || changedFieldId !== runtime.sourceId) return null;
    if (value !== undefined && value !== null && value !== "" &&
        (typeof value !== "string" || !runtime.medicineCodes.has(value))) return null;
    const code = typeof value === "string" && value ? value : undefined;
    const assigned = code && Object.hasOwn(runtime.assignments, code) ? runtime.assignments[code] : undefined;
    return { [runtime.targetId]: code ? assigned ?? runtime.defaultUnitCode : undefined };
}

export function unitAllowedByRules(
    runtime: MedicineUnitRuntime | undefined,
    code: string,
    rules: ProgramRuleResult,
): boolean {
    if (!runtime) return false;
    const id = runtime.targetId;
    return filterRuleOptions(runtime.unitOptions, runtime.optionGroups, {
        hiddenOptions: rules.hiddenOptions[id],
        shownOptions: rules.shownOptions[id],
        hiddenOptionGroups: rules.hiddenOptionGroups[id],
        shownOptionGroups: rules.shownOptionGroups[id],
    }).some((option) => option.code === code);
}
