import { afterEach, describe, expect, it, vi } from "vitest";
import { createNodeSqliteDriver } from "@/db/sqlite/test-support/node-sqlite-driver";
import { createSchema } from "@/db/sqlite/schema";
import { sqliteMetadataStore } from "@/db/sqlite/metadata-store";
import {
    emptyStageHierarchyConfig,
    emptyUIConfig,
    type Engine,
} from "@/schemas";
import {
    getConfiguredPageSize,
    getMetadataVersionRecord,
    patchSyncState,
    pullStageHierarchyConfig,
    pullMedicineUnitConfig,
    pullUiConfig,
} from "@/machines/sync-metadata-actors";

function fakeEngine(query: Engine["query"]): Engine {
    return { query } as unknown as Engine;
}

describe("sync-metadata-actors", () => {
    let close: (() => void) | undefined;
    afterEach(() => {
        close?.();
        close = undefined;
    });

    describe("pullUiConfig", () => {
        it("fetches from the dataStore and persists it on success", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const engine = fakeEngine(
                vi.fn().mockResolvedValue({
                    uiConfig: { dataPullPageSize: 42 },
                }),
            );

            const result = await pullUiConfig(
                sqliteMetadataStore(driver), engine);

            expect(result).toEqual({ dataPullPageSize: 42 });
            const row = await driver.execute<{ data: string }>(
                "SELECT data FROM ui_config WHERE id = 'main'",
            );
            expect(JSON.parse(row.rows[0]!.data)).toEqual({
                id: "main",
                config: { dataPullPageSize: 42 },
            });
        });

        it("keeps the existing local config (does not wipe it) when the fetch fails", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const store = sqliteMetadataStore(driver);
            await pullUiConfig(
                store,
                fakeEngine(
                    vi.fn().mockResolvedValue({
                        uiConfig: { dataPullPageSize: 42 },
                    }),
                ),
            );

            const result = await pullUiConfig(
                store,
                fakeEngine(vi.fn().mockRejectedValue(new Error("offline"))),
            );

            expect(result).toEqual({ dataPullPageSize: 42 });
            const row = await store.getRow<{ config: unknown }>(
                "ui_config",
                "main",
            );
            expect(row?.config).toEqual({ dataPullPageSize: 42 });
        });

        it("falls back to emptyUIConfig and persists it when the fetch fails and nothing is stored yet", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const engine = fakeEngine(
                vi.fn().mockRejectedValue(new Error("offline")),
            );

            const result = await pullUiConfig(
                sqliteMetadataStore(driver), engine);

            expect(result).toEqual(emptyUIConfig);
            const row = await driver.execute<{ data: string }>(
                "SELECT data FROM ui_config WHERE id = 'main'",
            );
            expect(JSON.parse(row.rows[0]!.data)).toEqual({
                id: "main",
                config: emptyUIConfig,
            });
        });
    });

    describe("pullStageHierarchyConfig", () => {
        it("fetches and persists on success", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const engine = fakeEngine(
                vi.fn().mockResolvedValue({
                    stageHierarchy: [{ parent: "a", child: "b" }],
                }),
            );

            const result = await pullStageHierarchyConfig(sqliteMetadataStore(driver), engine);

            expect(result).toEqual([{ parent: "a", child: "b" }]);
        });

        it("falls back to emptyStageHierarchyConfig on failure", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const engine = fakeEngine(
                vi.fn().mockRejectedValue(new Error("offline")),
            );

            const result = await pullStageHierarchyConfig(sqliteMetadataStore(driver), engine);

            expect(result).toEqual(emptyStageHierarchyConfig);
        });
    });

    describe("pullMedicineUnitConfig", () => {
        it("expands grouped server assignments for the form and offline cache", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const store = sqliteMetadataStore(driver);
            const grouped = { revision: "r2", medicineOptionSetId: "meds", medicinesByUnit: { bottle: ["m1", "m2"], tablet: ["m3"] } };
            const expected = { revision: "r2", medicineOptionSetId: "meds", assignments: { m1: "bottle", m2: "bottle", m3: "tablet" } };
            expect(await pullMedicineUnitConfig(store, fakeEngine(vi.fn().mockResolvedValue({ medicineUnits: grouped })))).toEqual(expected);
            expect((await store.getRow<{ config: unknown }>("medicine_unit_config", "main"))?.config).toEqual(expected);
        });

        it("stores the shared mapping and keeps it when the next pull is offline", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const store = sqliteMetadataStore(driver);
            const config = { revision: "r1", medicineOptionSetId: "meds", assignments: { m1: "tablet" } };
            expect(await pullMedicineUnitConfig(store, fakeEngine(vi.fn().mockResolvedValue({ medicineUnits: config })))).toEqual(config);
            expect(await pullMedicineUnitConfig(store, fakeEngine(vi.fn().mockRejectedValue(new Error("offline"))))).toEqual(config);
            expect((await store.getRow<{ config: unknown }>("medicine_unit_config", "main"))?.config).toEqual(config);
        });
    });

    describe("getConfiguredPageSize", () => {
        it("returns the fresh dataStore value and persists it", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const engine = fakeEngine(
                vi.fn().mockResolvedValue({
                    uiConfig: { dataPullPageSize: 250 },
                }),
            );

            const result = await getConfiguredPageSize(
                sqliteMetadataStore(driver), engine);

            expect(result).toBe(250);
        });

        it("falls back to the last locally persisted value when the fetch fails", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            await pullUiConfig(
                sqliteMetadataStore(driver),
                fakeEngine(
                    vi.fn().mockResolvedValue({
                        uiConfig: { dataPullPageSize: 99 },
                    }),
                ),
            );

            const result = await getConfiguredPageSize(
                sqliteMetadataStore(driver),
                fakeEngine(vi.fn().mockRejectedValue(new Error("offline"))),
            );

            expect(result).toBe(99);
        });

        it("returns undefined when offline with no prior local value", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);

            const result = await getConfiguredPageSize(
                sqliteMetadataStore(driver),
                fakeEngine(vi.fn().mockRejectedValue(new Error("offline"))),
            );

            expect(result).toBeUndefined();
        });
    });

    describe("patchSyncState", () => {
        async function readSyncState(driver: Parameters<typeof sqliteMetadataStore>[0]) {
            const row = await driver.execute<{ data: string }>(
                "SELECT data FROM sync_state WHERE id = 'current'",
            );
            return JSON.parse(row.rows[0]!.data);
        }

        it("updates one checkpoint without touching the other", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const store = sqliteMetadataStore(driver);

            await patchSyncState(store, { lastPushAt: "2026-01-02T00:00:00Z" });
            await patchSyncState(store, { lastPullAt: "2026-01-01T00:00:00.000" });

            const parsed = await readSyncState(driver);
            expect(parsed.lastPullAt).toBe("2026-01-01T00:00:00.000");
            expect(parsed.lastPushAt).toBe("2026-01-02T00:00:00Z");
            expect(parsed.status).toBe("idle");
        });

        it("lands both of two concurrent patches (pull and push regions run in parallel)", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const store = sqliteMetadataStore(driver);

            await Promise.all([
                patchSyncState(store, { lastPullAt: "pull" }),
                patchSyncState(store, { lastPushAt: "push" }),
            ]);

            const parsed = await readSyncState(driver);
            expect(parsed.lastPullAt).toBe("pull");
            expect(parsed.lastPushAt).toBe("push");
        });

        it("rejects a failed write and keeps later writes working", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);
            const store = sqliteMetadataStore(driver);
            const failing = {
                ...store,
                putRow: vi.fn().mockRejectedValue(new Error("disk full")),
            } as typeof store;

            await expect(
                patchSyncState(failing, { lastPullAt: "lost" }),
            ).rejects.toThrow("disk full");
            await patchSyncState(store, { lastPullAt: "kept" });

            expect((await readSyncState(driver)).lastPullAt).toBe("kept");
        });
    });

    describe("getMetadataVersionRecord", () => {
        it("returns undefined when no version has been recorded yet", async () => {
            const { driver, close: c } = createNodeSqliteDriver();
            close = c;
            await createSchema(driver);

            const result = await getMetadataVersionRecord(sqliteMetadataStore(driver));

            expect(result).toBeUndefined();
        });
    });
});
