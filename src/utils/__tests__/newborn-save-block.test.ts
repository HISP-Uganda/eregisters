import { describe, expect, it } from "vitest";
import type { FlattenedEvent, FlattenedTrackedEntity, ProgramRuleResult, ProgramStage } from "@/schemas";
import { newbornFormFields, newbornMissing, showsNewborns } from "@/utils/newborn-save-block";

const stage = {
    programStageDataElements: [
        { compulsory: true, dataElement: { id: "weight" } },
        { compulsory: false, dataElement: { id: "muac" } },
        { compulsory: true, dataElement: { id: "motherOnly" } },
        { compulsory: false, dataElement: { id: "temp" } },
    ],
    programStageSections: [
        { id: "s1", name: "Triage", dataElements: [{ id: "weight" }, { id: "temp" }] },
        { id: "s2", name: "Child Health Services", dataElements: [{ id: "muac" }] },
        { id: "s3", name: "Maternity", dataElements: [{ id: "motherOnly" }] },
    ],
} as unknown as ProgramStage;

const child = (id: string, firstName: string) =>
    ({ trackedEntity: id, attributes: { KSq9EyZ8ZFi: firstName } }) as unknown as FlattenedTrackedEntity;
const event = (te: string, dataValues: Record<string, unknown>) =>
    ({ event: `e-${te}`, trackedEntity: te, dataValues }) as unknown as FlattenedEvent;
const labels = new Map([["weight", "Weight"], ["muac", "MUAC"], ["temp", "Temperature"], ["motherOnly", "Mother field"]]);
const noRules = () => null;

describe("newborn save block", () => {
    it("only counts compulsory fields on the newborn's sections", () => {
        expect(newbornFormFields(stage)).toEqual({ formIds: ["weight", "temp", "muac"], requiredIds: ["weight"] });
    });

    it("shows newborns only while a Maternity or Postnatal section is visible", () => {
        expect(showsNewborns(stage, [])).toBe(true);
        expect(showsNewborns(stage, ["s3"])).toBe(false);
    });

    it("flags a child whose form was never opened, and empty required fields", () => {
        const { formIds, requiredIds } = newbornFormFields(stage);
        const missing = newbornMissing({
            children: [child("a", "Jane"), child("b", "John")],
            childEvents: [event("a", { weight: "" })],
            formIds, requiredIds, labels, evaluate: noRules,
        });
        expect(missing.map((m) => m.label)).toEqual(["Jane: Weight", "John: newborn form not filled"]);
    });

    it("applies rule-mandatory fields on the form, and rule-hidden fields", () => {
        const { formIds, requiredIds } = newbornFormFields(stage);
        const evaluate = () => ({ mandatoryFields: ["temp", "motherOnly"], hiddenFields: ["weight"] }) as unknown as ProgramRuleResult;
        const missing = newbornMissing({
            children: [child("a", "Jane")],
            childEvents: [event("a", {})],
            formIds, requiredIds, labels, evaluate,
        });
        expect(missing.map((m) => m.label)).toEqual(["Jane: Temperature"]);
    });

    it("is empty when every child is filled", () => {
        const { formIds, requiredIds } = newbornFormFields(stage);
        expect(newbornMissing({
            children: [child("a", "Jane")],
            childEvents: [event("a", { weight: 3.2 })],
            formIds, requiredIds, labels, evaluate: noRules,
        })).toEqual([]);
    });
});
