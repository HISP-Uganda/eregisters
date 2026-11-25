import type {
	FlattenedEvent,
	FlattenedTrackedEntity,
	ProgramRuleResult,
	ProgramStage,
} from "@/schemas";
import { computeSaveBlock, type BlockItem } from "./save-block";

/** Visit sections that show the newborn tabs. */
const NEWBORN_SECTIONS = ["Maternity", "Postnatal"];
/** Sections of the visit stage shown on a newborn's tab. */
const NEWBORN_FORM_SECTIONS = ["Triage", "Child Health Services"];

/** A child's display name and date of birth from its attributes. */
export function childParts(
	attributes: FlattenedTrackedEntity["attributes"],
): { name: string; dob: string } {
	const firstName = attributes["KSq9EyZ8ZFi"];
	const surname = attributes["TWPNbc9O2nK"];
	const dob = attributes["Y3DE5CZWySr"];
	const name = `${firstName || "Unknown"} ${surname || ""}`.trim();
	return {
		name: name.length > 0 ? name : "Unknown",
		dob: dob ? String(dob) : "No DOB",
	};
}

/** Whether the visit shows the newborn tabs (a Maternity or Postnatal section is visible). */
export function showsNewborns(stage: ProgramStage | undefined, hiddenSections: string[]): boolean {
	return (stage?.programStageSections ?? []).some(
		(s) => NEWBORN_SECTIONS.includes(s.name) && !hiddenSections.includes(s.id),
	);
}

/**
 * The fields on a newborn's tab, and which of them are compulsory. The child
 * event uses the visit's stage, but only these sections are shown, so the
 * stage's other compulsory fields (the mother's) don't apply.
 */
export function newbornFormFields(stage: ProgramStage | undefined): {
	formIds: string[];
	requiredIds: string[];
} {
	const compulsory = new Set(
		(stage?.programStageDataElements ?? [])
			.filter((psde) => psde.compulsory)
			.map((psde) => psde.dataElement.id),
	);
	const formIds = (stage?.programStageSections ?? [])
		.filter((s) => NEWBORN_FORM_SECTIONS.includes(s.name))
		.flatMap((s) => s.dataElements.map((de) => de.id));
	return { formIds, requiredIds: formIds.filter((id) => compulsory.has(id)) };
}

/**
 * What each newborn still needs before the visit can be saved: its form, if
 * its tab was never opened, or its empty required fields (compulsory, or made
 * mandatory by a rule, and not hidden by one).
 */
export function newbornMissing(input: {
	children: FlattenedTrackedEntity[];
	childEvents: FlattenedEvent[];
	formIds: string[];
	requiredIds: string[];
	labels: Map<string, string>;
	evaluate: (event: FlattenedEvent, child: FlattenedTrackedEntity) => ProgramRuleResult | null | undefined;
}): BlockItem[] {
	const onForm = new Set(input.formIds);
	const missing: BlockItem[] = [];
	for (const child of input.children) {
		const { name } = childParts(child.attributes);
		const event = input.childEvents.find((e) => e.trackedEntity === child.trackedEntity);
		if (!event) {
			missing.push({ id: `${child.trackedEntity}:form`, label: `${name}: newborn form not filled` });
			continue;
		}
		const result = input.evaluate(event, child);
		const block = computeSaveBlock({
			metadataMandatoryIds: input.requiredIds,
			ruleMandatoryIds: (result?.mandatoryFields ?? []).filter((id) => onForm.has(id)),
			hiddenIds: result?.hiddenFields ?? [],
			values: event.dataValues ?? {},
			labels: input.labels,
			errors: [],
		});
		for (const item of block.missing) {
			missing.push({ id: `${child.trackedEntity}:${item.id}`, label: `${name}: ${item.label}` });
		}
	}
	return missing;
}
