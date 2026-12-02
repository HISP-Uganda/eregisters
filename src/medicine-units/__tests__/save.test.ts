import { describe, expect, it, vi } from "vitest";
import { saveMedicineUnitConfig } from "../save";
import { emptyMedicineUnitConfig } from "../config";
import type { Engine } from "@/schemas";
import type { MetadataStore } from "@/db/metadata-store";

const draft = { ...emptyMedicineUnitConfig, programStageId: "DA0Yt3V16AN", assignments: { m1: "bottle", m2: "bottle", m3: "tablet" } };

describe("saveMedicineUnitConfig", () => {
    it("rejects a stale revision before mutating either store", async () => {
        const mutate = vi.fn();
        const putRow = vi.fn();
        const engine = { query: vi.fn().mockResolvedValue({ current: { ...draft, revision: "newer" } }), mutate } as unknown as Engine;
        await expect(saveMedicineUnitConfig(engine, { putRow } as unknown as MetadataStore, "old", draft))
            .rejects.toThrow("changed on the server");
        expect(mutate).not.toHaveBeenCalled();
        expect(putRow).not.toHaveBeenCalled();
    });

    it("saves to server before updating the offline cache", async () => {
        const calls: string[] = [];
        const engine = {
            query: vi.fn().mockImplementation(async (request: Record<string, unknown>) => {
                if ("current" in request) return { current: { ...draft, revision: "old" } };
                if ("meta" in request) return { meta: { id: "keyId" } };
                return { sharing: { object: { publicAccess: "r-------", user: { id: "admin" } } } };
            }),
            mutate: vi.fn().mockImplementation(async () => { calls.push("server"); }),
        } as unknown as Engine;
        const store = { putRow: vi.fn().mockImplementation(async () => { calls.push("cache"); }) } as unknown as MetadataStore;
        const saved = await saveMedicineUnitConfig(engine, store, "old", draft);
        expect(saved.revision).not.toBe("old");
        expect(calls).toEqual(["server", "cache"]);
        expect(engine.mutate).toHaveBeenCalledWith(expect.objectContaining({
            type: "update",
            data: expect.objectContaining({
                medicinesByUnit: { bottle: ["m1", "m2"], tablet: ["m3"] },
            }),
        }));
        expect((engine.mutate as ReturnType<typeof vi.fn>).mock.calls[0][0].data).not.toHaveProperty("assignments");
    });

    it("does not treat an offline read as an absent key", async () => {
        const mutate = vi.fn();
        const engine = { query: vi.fn().mockRejectedValue(new Error("offline")), mutate } as unknown as Engine;
        await expect(saveMedicineUnitConfig(engine, { putRow: vi.fn() } as unknown as MetadataStore, "", draft)).rejects.toThrow("offline");
        expect(mutate).not.toHaveBeenCalled();
    });

    it("creates the key at its documented endpoint and restricts public write", async () => {
        let publicAccess = "rw------";
        const mutate = vi.fn().mockImplementation(async (request: { resource: string; data: { object?: { publicAccess?: string } } }) => {
            if (request.resource === "sharing") publicAccess = request.data.object?.publicAccess ?? publicAccess;
        });
        const engine = {
            query: vi.fn().mockImplementation(async (request: Record<string, unknown>) => {
                if ("current" in request) throw { httpStatusCode: 404 };
                if ("meta" in request) return { meta: { id: "keyId" } };
                return { sharing: { object: { publicAccess, user: { id: "admin" }, userAccesses: [], userGroupAccesses: [] } } };
            }),
            mutate,
        } as unknown as Engine;
        await saveMedicineUnitConfig(engine, { putRow: vi.fn() } as unknown as MetadataStore, "", draft);
        expect(mutate).toHaveBeenCalledWith(expect.objectContaining({ type: "create", resource: "dataStore/eregisters/medicine-dispensing-units" }));
        expect(mutate).toHaveBeenCalledWith(expect.objectContaining({ type: "create", resource: "sharing", data: expect.objectContaining({ object: expect.objectContaining({ publicAccess: "r-------" }) }) }));
    });
});
