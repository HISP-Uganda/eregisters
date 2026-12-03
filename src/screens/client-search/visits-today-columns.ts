import dayjs from "dayjs";
import { optionTokens } from "@/analytics/value-format";
import type { useMetadata } from "@/hooks/useMetadata";
import type { FlattenedTrackedEntity } from "@/schemas";
import { MAIN_STAGE } from "@/screens/tracked-entity/client";
import type { LastVisits } from "./client-lists";

type Metadata = ReturnType<typeof useMetadata>;

export interface VisitsTodayColumnChoice {
    key: string;
    title: string;
    label: string;
    optionSetId?: string;
    options: Array<{ id: string; code: string; name: string }>;
}

/** Selected values per visible column. Multiple options within one column are alternatives. */
export type VisitsTodayFilters = Record<string, string[]>;

const optionNameCache = new WeakMap<VisitsTodayColumnChoice, Map<string, string>>();

function optionNames(choice: VisitsTodayColumnChoice) {
    let names = optionNameCache.get(choice);
    if (!names) {
        names = new Map();
        for (const option of choice.options) {
            names.set(option.id, option.name);
            names.set(option.code, option.name);
        }
        optionNameCache.set(choice, names);
    }
    return names;
}

function optionsFor(
    optionSet: { id: string; options?: Array<{ id: string; code: string; name: string }> } | undefined,
    metadata: Metadata,
) {
    return optionSet ? metadata.optionSets.get(optionSet.id) ?? optionSet.options ?? [] : [];
}

/** Fields available for the one-row-per-client Visits Today list. */
export function visitsTodayColumnChoices(metadata: Metadata): VisitsTodayColumnChoice[] {
    const attributes = metadata.program.programTrackedEntityAttributes.map(({ trackedEntityAttribute }) => {
        const attribute = metadata.trackedEntityAttributes.get(trackedEntityAttribute.id) ?? trackedEntityAttribute;
        const title = attribute.displayFormName || attribute.name || attribute.id;
        return {
            key: `attribute:${attribute.id}`,
            title,
            label: `Attribute: ${title}`,
            optionSetId: attribute.optionSet?.id,
            options: optionsFor(attribute.optionSet, metadata),
        };
    });
    const stage = metadata.program.programStages.find(({ id }) => id === MAIN_STAGE);
    const elements = (stage?.programStageDataElements ?? []).map(({ dataElement: stageElement }) => {
        const element = metadata.dataElements.get(stageElement.id) ?? stageElement;
        const title = element.formName || element.name || element.id;
        return {
            key: `dataElement:${element.id}`,
            title,
            label: `Visit data element: ${title}`,
            optionSetId: element.optionSet?.id,
            options: optionsFor(element.optionSet, metadata),
        };
    });
    return [
        { key: "system:lastVisit", title: "Last Visit", label: "Last Visit", options: [] },
        ...attributes,
        { key: "system:registeringFacility", title: "Registering Facility", label: "Registering Facility", options: [] },
        ...elements,
    ];
}

/** Preserve the existing list until an administrator explicitly configures it. */
export function resolveVisitsTodayColumns(metadata: Metadata, configured: string[] | undefined) {
    const choices = visitsTodayColumnChoices(metadata);
    const byKey = new Map(choices.map((choice) => [choice.key, choice]));
    const defaultKeys = [
        "system:lastVisit",
        ...metadata.program.programTrackedEntityAttributes
            .filter(({ displayInList }) => displayInList)
            .map(({ trackedEntityAttribute }) => `attribute:${trackedEntityAttribute.id}`),
        "system:registeringFacility",
    ];
    const keys = configured === undefined ? defaultKeys : configured;
    const selected = [...new Set(keys)].flatMap((key) => {
        const choice = byKey.get(key);
        return choice ? [choice] : [];
    });
    return selected.length ? selected : defaultKeys.flatMap((key) => {
        const choice = byKey.get(key);
        return choice ? [choice] : [];
    });
}

export function visitsTodayRawValue(
    choice: VisitsTodayColumnChoice,
    client: FlattenedTrackedEntity,
    lastVisits: LastVisits,
    visitValues: Map<string, Record<string, unknown>>,
    metadata: Metadata,
): unknown {
    if (choice.key === "system:lastVisit") {
        const latest = lastVisits.get(client.trackedEntity);
        return latest ? dayjs(latest.date).format("YYYY-MM-DD HH:mm") : "";
    }
    if (choice.key === "system:registeringFacility") {
        return client.orgUnit === metadata.orgUnit ? metadata.orgUnitName : "N/A";
    }
    if (choice.key.startsWith("attribute:")) return client.attributes[choice.key.slice("attribute:".length)];
    if (choice.key.startsWith("dataElement:")) return visitValues.get(client.trackedEntity)?.[choice.key.slice("dataElement:".length)];
    return undefined;
}

export function visitsTodayDisplayValue(choice: VisitsTodayColumnChoice, raw: unknown): string {
    if (raw === undefined || raw === null || raw === "") return "";
    if (choice.key === "attribute:oTI0DLitzFY") {
        return String(raw).split("(")[1]?.replace(")", "") ?? "";
    }
    if (!choice.optionSetId) return String(raw);
    const names = optionNames(choice);
    return optionTokens(raw).map((token) => names.get(token) ?? token).join(", ");
}

/** Filters combine across columns with AND; selected options within a column combine with OR. */
export function filterVisitsTodayClients(
    clients: FlattenedTrackedEntity[],
    choices: VisitsTodayColumnChoice[],
    filters: VisitsTodayFilters,
    lastVisits: LastVisits,
    visitValues: Map<string, Record<string, unknown>>,
    metadata: Metadata,
) {
    const active = choices.flatMap((choice) => {
        const selected = filters[choice.key]?.filter(Boolean);
        if (!selected?.length) return [];
        const acceptedOptions = new Set<string>();
        if (choice.optionSetId) {
            const byValue = new Map(choice.options.flatMap((option) => [
                [option.id, option], [option.code, option],
            ] as const));
            for (const value of selected) {
                const option = byValue.get(value);
                acceptedOptions.add(option?.id ?? value);
                acceptedOptions.add(option?.code ?? value);
            }
        }
        return [{ choice, selected, acceptedOptions }];
    });
    if (!active.length) return clients;
    return clients.filter((client) => active.every(({ choice, selected, acceptedOptions }) => {
        const raw = visitsTodayRawValue(choice, client, lastVisits, visitValues, metadata);
        if (choice.optionSetId) {
            return optionTokens(raw).some((value) => acceptedOptions.has(value));
        }
        const display = visitsTodayDisplayValue(choice, raw).toLocaleLowerCase();
        return selected.some((value) => display.includes(value.trim().toLocaleLowerCase()));
    }));
}
