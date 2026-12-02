type StageFields = { programStageDataElements: Array<{ dataElement: { id: string } }> };
type Field = { id: string; name: string; formName?: string; optionSet?: { id: string } };

/** Candidate data elements for one option set in Medicines and Supplies. */
export function stageFieldChoices(
    stage: StageFields | undefined,
    dataElements: ReadonlyMap<string, Field>,
    optionSetId: string,
): Array<{ value: string; label: string }> {
    return (stage?.programStageDataElements ?? [])
        .map(({ dataElement }) => ({ id: dataElement.id, field: dataElements.get(dataElement.id) }))
        .sort((a, b) => Number(b.field?.optionSet?.id === optionSetId) - Number(a.field?.optionSet?.id === optionSetId))
        .map(({ id, field }) => ({
            value: id,
            label: !field
                ? `${id} (metadata unavailable)`
                : field.optionSet?.id === optionSetId
                    ? field.formName || field.name
                    : `${field.formName || field.name} (${field.optionSet?.id ? `option set: ${field.optionSet.id}` : "no option set"})`,
        }));
}
