import { createActor, fromPromise, waitFor } from "xstate";
import type { InputFrom } from "xstate";
import { describe, expect, it, vi } from "vitest";
import type { FormInstance } from "antd";
import type { FlattenedEvent } from "@/schemas";
import { eventFormMachine } from "../event-form";
import type { MedicineUnitRuntime } from "@/medicine-units/autofill";

vi.mock("@/db/collections", () => ({ getEventsCollection: vi.fn() }));

describe("occurredAt date auto-fill in the event form", () => {
    function startForm(initial: Record<string, unknown>, rules: unknown[] = [], variables: unknown[] = []) {
        const values = { ...initial };
        const saves: Record<string, unknown>[] = [];
        const form = {
            setFieldsValue: (updates: Record<string, unknown>) => Object.assign(values, updates),
            getFieldsValue: () => ({ ...values }),
            getFieldValue: (key: string) => values[key],
        } as unknown as FormInstance;
        const machine = eventFormMachine.provide({
            actors: { persist: fromPromise(async ({ input }: { input: { event: FlattenedEvent; formData: Record<string, any> } }) => { saves.push({ ...input.formData }); }) },
        });
        const actor = createActor(machine, { input: {
            event: { event: "e", dataValues: initial }, program: "p", programStage: "s",
            programRules: rules, programRuleVariables: variables, enrollment: {}, trackedEntity: { attributes: {} },
            validDataElements: new Set(["date", "hide"]), allEnrollmentEvents: [], form,
        } as unknown as InputFrom<typeof machine> }).start();
        return { actor, values, saves, form };
    }

    it("fills a blank date on opening and persists it", async () => {
        const { actor, values, saves } = startForm({ occurredAt: "2026-06-10", date: "" });
        try {
            actor.send({ type: "FIELD_CHANGED", formData: {}, autoFillDateIds: ["date"] });
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
            expect(values.date).toBe("2026-06-10");
            expect(saves.at(-1)?.date).toBe("2026-06-10");
        } finally { actor.stop(); }
    });

    it("fills after the event date is set but preserves a clinician's date", async () => {
        const { actor, values, form } = startForm({ date: "" });
        try {
            form.setFieldsValue({ occurredAt: "2026-06-10" });
            actor.send({ type: "FIELD_CHANGED", changedFieldId: "occurredAt", formData: { occurredAt: "2026-06-10" }, autoFillDateIds: ["date"] });
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
            expect(values.date).toBe("2026-06-10");
            form.setFieldsValue({ date: "2026-06-09", occurredAt: "2026-06-11" });
            actor.send({ type: "FIELD_CHANGED", changedFieldId: "occurredAt", formData: { date: "2026-06-09", occurredAt: "2026-06-11" }, autoFillDateIds: ["date"] });
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
            expect(values.date).toBe("2026-06-09");
        } finally { actor.stop(); }
    });

    it("fills a configured blank date when a program rule unhides it", async () => {
        const rules = [{ id: "hide-date", condition: "d2:hasValue(V{hide})", program: { id: "p" }, programRuleActions: [
            { programRuleActionType: "HIDEFIELD", dataElement: { id: "date" } },
        ] }];
        const variables = [{ name: "hide", programRuleVariableSourceType: "DATAELEMENT_CURRENT_EVENT", dataElement: { id: "hide" } }];
        const { actor, values, saves, form } = startForm({ occurredAt: "2026-06-10", hide: "yes", date: "", otherDate: "" }, rules, variables);
        try {
            expect(actor.getSnapshot().context.ruleResult.hiddenFields).toContain("date");
            actor.send({ type: "SET_AUTO_FILL_DATE_IDS", fieldIds: ["date", "otherDate"] });
            actor.send({ type: "FIELD_CHANGED", formData: {}, autoFillDateIds: ["otherDate"] });
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
            expect(values.date).toBeUndefined();
            expect(values.otherDate).toBe("2026-06-10");
            expect(actor.getSnapshot().context.autoFillDateIds).toContain("date");
            form.setFieldsValue({ hide: undefined });
            actor.send({ type: "FIELD_CHANGED", changedFieldId: "hide", formData: { hide: undefined } });
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
            expect(actor.getSnapshot().context.ruleResult.hiddenFields).not.toContain("date");
            expect(values.date).toBe("2026-06-10");
            expect(saves.at(-1)?.date).toBe("2026-06-10");
        } finally { actor.stop(); }
    });
});

describe("event date rules during persistence", () => {
    it.each([
        [undefined, "2026-01-02"],
        ["2026-01-02", undefined],
        ["2026-01-02", ""],
    ])("updates rules and queues a save when the date changes from %s to %s", async (initialDate, nextDate) => {
        let finishSave!: () => void;
        const pendingSave = new Promise<void>((resolve) => { finishSave = resolve; });
        const persist = vi.fn(({ input }: { input: { event: FlattenedEvent; formData: Record<string, any> } }) => {
            return pendingSave;
        });
        const machine = eventFormMachine.provide({
            actors: { persist: fromPromise(persist) },
        });
        const values: Record<string, any> = {};
        const form = {
            setFieldsValue: (updates: Record<string, any>) => Object.assign(values, updates),
            getFieldsValue: () => ({ ...values }),
            getFieldValue: (key: string) => values[key],
        } as unknown as FormInstance;
        const input = {
            event: { event: "e", occurredAt: "2026-10-20", dataValues: { occurredAt: initialDate } },
            program: "p",
            programStage: "s",
            programRules: [{
                id: "date-required",
                condition: "d2:hasValue(V{event_date})",
                program: { id: "p" },
                programRuleActions: [{ programRuleActionType: "HIDEFIELD", dataElement: { id: "target" } }],
            }],
            programRuleVariables: [],
            enrollment: {},
            trackedEntity: { attributes: {} },
            validDataElements: new Set<string>(),
            allEnrollmentEvents: [],
            form,
        } as unknown as InputFrom<typeof machine>;
        const actor = createActor(machine, { input }).start();
        try {
            expect(actor.getSnapshot().context.ruleResult.hiddenFields).toEqual(initialDate ? ["target"] : []);
            actor.send({ type: "FIELD_CHANGED", formData: { other: "value" } });
            expect(actor.getSnapshot().matches("persisting")).toBe(true);
            form.setFieldsValue({ occurredAt: nextDate });
            actor.send({ type: "FIELD_CHANGED", formData: { occurredAt: nextDate } });
            expect(actor.getSnapshot().context.ruleResult.hiddenFields).toEqual(nextDate ? ["target"] : []);
            expect(persist).toHaveBeenCalledTimes(1);
            finishSave();
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
            expect(actor.getSnapshot().context.formData.occurredAt).toBe(nextDate);
            expect(actor.getSnapshot().context.ruleResult.hiddenFields).toEqual(nextDate ? ["target"] : []);
            expect(persist).toHaveBeenCalledTimes(2);
            expect(persist.mock.calls[1][0].input.formData.occurredAt).toBe(nextDate);
        } finally {
            actor.stop();
        }
    });
});

describe("medicine dispensing unit in the event form", () => {
    const medicineUnit: MedicineUnitRuntime = {
        sourceId: "medicine", targetId: "unit", defaultUnitCode: "tablet",
        assignments: { m1: "bottle" }, medicineCodes: new Set(["m1", "m2"]),
        unitOptions: [{ id: "tablet-id", code: "tablet" }, { id: "bottle-id", code: "bottle" }, { id: "capsule-id", code: "capsule" }],
        optionGroups: new Map(),
    };

    function startForm(rules: unknown[] = [], initial: Record<string, unknown> = {}) {
        const values = { ...initial };
        const saves: Record<string, unknown>[] = [];
        const form = {
            setFieldsValue: (updates: Record<string, unknown>) => Object.assign(values, updates),
            getFieldsValue: () => ({ ...values }),
            getFieldValue: (key: string) => values[key],
        } as unknown as FormInstance;
        const machine = eventFormMachine.provide({
            actors: { persist: fromPromise(async ({ input }: { input: { event: FlattenedEvent; formData: Record<string, any> } }) => { saves.push({ ...input.formData }); }) },
        });
        const actor = createActor(machine, { input: {
            event: { event: "e", programStage: "DA0Yt3V16AN", dataValues: initial },
            program: "p", programStage: "DA0Yt3V16AN", programRules: rules,
            programRuleVariables: [], enrollment: {}, trackedEntity: { attributes: {} },
            validDataElements: new Set(["medicine", "unit"]), allEnrollmentEvents: [], form,
        } as unknown as InputFrom<typeof machine> }).start();
        const change = async (field: string, value: unknown) => {
            form.setFieldsValue({ [field]: value });
            actor.send({ type: "FIELD_CHANGED", changedFieldId: field, medicineUnit, formData: { [field]: value } } as never);
            await waitFor(actor, (snapshot) => snapshot.matches("editing"));
        };
        return { actor, values, saves, change };
    }

    it("fills from explicit then default, permits an override, and clears on medicine removal", async () => {
        const { actor, values, saves, change } = startForm([], { medicine: "m1", unit: "tablet" });
        try {
            expect(values.unit).toBe("tablet"); // opening does not recalculate
            await change("medicine", "m2");
            expect(values.unit).toBe("tablet");
            await change("medicine", "m1");
            expect(values.unit).toBe("bottle");
            expect(saves.at(-1)?.unit).toBe("bottle");
            await change("unit", "capsule");
            expect(values.unit).toBe("capsule");
            await change("medicine", "m2");
            expect(values.unit).toBe("tablet");
            expect(saves.at(-1)?.unit).toBe("tablet");
            await change("medicine", undefined);
            expect(values.unit).toBeUndefined();
            expect(saves.at(-1)?.unit).toBeUndefined();
        } finally { actor.stop(); }
    });

    it("lets a rule assignment replace the automatic unit", async () => {
        const rules = [{ id: "assign", condition: "true", program: { id: "p" }, programRuleActions: [
            { programRuleActionType: "ASSIGN", dataElement: { id: "unit" }, data: "'tablet'" },
        ] }];
        const { actor, values, saves, change } = startForm(rules);
        try {
            await change("medicine", "m1");
            expect(values.unit).toBe("tablet");
            expect(saves.at(-1)?.unit).toBe("tablet");
        } finally { actor.stop(); }
    });

    it("clears an automatic unit hidden by a rule before saving", async () => {
        const rules = [{ id: "hide", condition: "true", program: { id: "p" }, programRuleActions: [
            { programRuleActionType: "HIDEFIELD", dataElement: { id: "unit" } },
        ] }];
        const { actor, values, saves, change } = startForm(rules);
        try {
            await change("medicine", "m1");
            expect(values.unit).toBeUndefined();
            expect(saves.at(-1)?.unit).toBeUndefined();
        } finally { actor.stop(); }
    });

    it("does not persist an auto unit excluded by rule option filtering", async () => {
        const rules = [{ id: "exclude", condition: "true", program: { id: "p" }, programRuleActions: [
            { programRuleActionType: "HIDEOPTION", dataElement: { id: "unit" }, option: { id: "bottle-id" } },
        ] }];
        const { actor, values, saves, change } = startForm(rules, { unit: "tablet" });
        try {
            await change("medicine", "m1");
            expect(values.unit).toBeUndefined();
            expect(saves.at(-1)?.unit).toBeUndefined();
        } finally { actor.stop(); }
    });
});
