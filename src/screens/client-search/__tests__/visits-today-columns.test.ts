import { describe, expect, it } from "vitest";
import type { FlattenedTrackedEntity } from "@/schemas";
import { MAIN_STAGE } from "@/screens/tracked-entity/client";
import { visitsTodayColumns } from "../client-columns";
import {
    filterVisitsTodayClients,
    resolveVisitsTodayColumns,
    visitsTodayColumnChoices,
    visitsTodayDisplayValue,
    visitsTodayRawValue,
} from "../visits-today-columns";

const options = [
    { id: "positive-id", code: "POS", name: "Positive" },
    { id: "negative-id", code: "NEG", name: "Negative" },
];
const metadata = {
    orgUnit: "facility-1",
    orgUnitName: "Facility One",
    trackedEntityAttributes: new Map(),
    dataElements: new Map(),
    optionSets: new Map([["result-options", options]]),
    program: {
        programTrackedEntityAttributes: [
            { trackedEntityAttribute: { id: "name", name: "Name", displayFormName: "Client name" }, displayInList: true },
            { trackedEntityAttribute: { id: "status", name: "Status", displayFormName: "Status", optionSet: { id: "result-options" } }, displayInList: false },
        ],
        programStages: [
            { id: MAIN_STAGE, programStageDataElements: [
                { dataElement: { id: "result", name: "Test result", formName: "Test result", optionSet: { id: "result-options" } } },
                { dataElement: { id: "notes", name: "Notes", formName: "Notes" } },
            ] },
            { id: "other-stage", programStageDataElements: [
                { dataElement: { id: "other", name: "Other stage", formName: "Other stage" } },
            ] },
        ],
    },
} as never;

const clients = [
    { trackedEntity: "a", orgUnit: "facility-1", attributes: { name: "Amina", status: "POS" } },
    { trackedEntity: "b", orgUnit: "facility-1", attributes: { name: "Beatrice", status: "NEG" } },
] as unknown as FlattenedTrackedEntity[];
const lastVisits = new Map([
    ["a", { at: 1, date: "2026-12-03T08:00:00" }],
    ["b", { at: 2, date: "2026-12-03T09:00:00" }],
]);
const visitValues = new Map([
    ["a", { result: "NEG", notes: "Follow up" }],
    ["b", { result: "positive-id", notes: "Review" }],
]);

describe("Visits Today columns", () => {
    it("offers program attributes and main-visit data elements, retaining current columns until configured", () => {
        const choices = visitsTodayColumnChoices(metadata);
        expect(choices.map(({ key }) => key)).toContain("attribute:status");
        expect(choices.map(({ key }) => key)).toContain("dataElement:result");
        expect(choices.map(({ key }) => key)).not.toContain("dataElement:other");
        expect(resolveVisitsTodayColumns(metadata, undefined).map(({ key }) => key)).toEqual([
            "system:lastVisit", "attribute:name", "system:registeringFacility",
        ]);
        expect(resolveVisitsTodayColumns(metadata, ["dataElement:result", "attribute:status"]).map(({ key }) => key)).toEqual([
            "dataElement:result", "attribute:status",
        ]);
    });

    it("reads the selected visit's data values and displays option names", () => {
        const result = visitsTodayColumnChoices(metadata).find(({ key }) => key === "dataElement:result")!;
        const raw = visitsTodayRawValue(result, clients[0], lastVisits, visitValues, metadata);
        expect(raw).toBe("NEG");
        expect(visitsTodayDisplayValue(result, raw)).toBe("Negative");
        expect(visitsTodayDisplayValue(result, "positive-id")).toBe("Positive");
    });

    it("filters option codes or ids and combines displayed-column filters without changing row order", () => {
        const choices = resolveVisitsTodayColumns(metadata, ["attribute:status", "dataElement:result", "attribute:name"]);
        expect(filterVisitsTodayClients(clients, choices, { "attribute:status": ["positive-id"] }, lastVisits, visitValues, metadata))
            .toEqual([clients[0]]);
        expect(filterVisitsTodayClients(clients, choices, { "dataElement:result": ["positive-id"] }, lastVisits, visitValues, metadata))
            .toEqual([clients[1]]);
        expect(filterVisitsTodayClients(clients, choices, { "dataElement:result": ["positive-id"], "attribute:name": ["BEA"] }, lastVisits, visitValues, metadata))
            .toEqual([clients[1]]);
        expect(filterVisitsTodayClients(clients, choices, { "attribute:name": ["a"] }, lastVisits, visitValues, metadata))
            .toEqual(clients);
        expect(filterVisitsTodayClients(clients, choices, { "dataElement:result": ["positive-id", "negative-id"] }, lastVisits, visitValues, metadata))
            .toEqual(clients);
        expect(filterVisitsTodayClients(clients, choices, { "attribute:status": ["positive-id", "negative-id"], "dataElement:result": ["positive-id"] }, lastVisits, visitValues, metadata))
            .toEqual([clients[1]]);
        const multiValueVisits = new Map(visitValues);
        multiValueVisits.set("a", { result: "POS, NEG", notes: "Follow up" });
        expect(filterVisitsTodayClients(clients, choices, { "dataElement:result": ["positive-id"] }, lastVisits, multiValueVisits, metadata))
            .toEqual(clients);
    });

    it("places option choices and text search on their table column headers", () => {
        const choices = resolveVisitsTodayColumns(metadata, ["dataElement:result", "attribute:name"]);
        const columns = visitsTodayColumns(choices, metadata, lastVisits, visitValues, { "dataElement:result": ["positive-id", "negative-id"], "attribute:name": ["bea"] });
        expect(columns[0]).toMatchObject({
            key: "dataElement:result",
            filterMultiple: true,
            filterSearch: true,
            filteredValue: ["positive-id", "negative-id"],
            filters: [{ value: "positive-id", text: "Positive" }, { value: "negative-id", text: "Negative" }],
        });
        expect(columns[1]).toMatchObject({ key: "attribute:name", filteredValue: ["bea"] });
        expect("filterDropdown" in columns[1]).toBe(true);
    });
});
