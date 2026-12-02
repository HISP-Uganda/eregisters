import type { Engine } from "@/schemas";
import type { MetadataStore } from "@/db/metadata-store";
import { emptyMedicineUnitConfig, type MedicineUnitConfig } from "./config";
import { fromStoredMedicineUnitConfig, toStoredMedicineUnitConfig } from "./storage";

const resource = "dataStore/eregisters/medicine-dispensing-units";

/** Best-effort stale-edit check; DHIS2 Data Store has no conditional update. */
export async function saveMedicineUnitConfig(
    engine: Engine,
    store: MetadataStore,
    expectedRevision: string,
    draft: MedicineUnitConfig,
): Promise<MedicineUnitConfig> {
    let current = emptyMedicineUnitConfig;
    let exists = false;
    try {
        const response = await engine.query({ current: { resource } }) as { current: Parameters<typeof fromStoredMedicineUnitConfig>[0] };
        current = fromStoredMedicineUnitConfig(response.current);
        exists = true;
    } catch (error) {
        // A failed read must never be interpreted as a missing key; only a
        // known 404 permits first-time creation.
        if (!isNotFound(error)) throw error;
    }
    if (current.revision !== expectedRevision) throw new Error("This mapping changed on the server. Reload before saving your edits.");
    const next = { ...draft, revision: crypto.randomUUID() };
    const stored = toStoredMedicineUnitConfig(next);
    if (exists) {
        await ensureReadOnlyPublicSharing(engine);
        await engine.mutate({ type: "update", resource: "dataStore/eregisters", id: "medicine-dispensing-units", data: stored as never });
    } else {
        await engine.mutate({ type: "create", resource, data: stored as never });
        await ensureReadOnlyPublicSharing(engine);
    }
    await store.putRow("medicine_unit_config", { id: "main", config: next });
    return next;
}

/** Keep field users' public read while removing the Data Store's default public write. */
async function ensureReadOnlyPublicSharing(engine: Engine): Promise<void> {
    const meta = await engine.query({ meta: { resource: `${resource}/metaData` } }) as { meta: { id: string } };
    if (!meta.meta?.id) throw new Error("Could not verify the mapping key's sharing ID.");
    const params = { type: "dataStore", id: meta.meta.id };
    const readSharing = async () => {
        const response = await engine.query({ sharing: { resource: "sharing", params } }) as {
            sharing: { object: Record<string, unknown> & { publicAccess?: string } };
        };
        if (!response.sharing?.object) throw new Error("Could not read mapping sharing settings.");
        return response.sharing.object;
    };
    const sharing = await readSharing();
    if (sharing.publicAccess === "r-------") return;
    await engine.mutate({ type: "create", resource: "sharing", params, data: {
        object: { ...sharing, publicAccess: "r-------", externalAccess: false },
    } as never });
    const confirmed = await readSharing();
    if (confirmed.publicAccess !== "r-------") throw new Error("Mapping sharing remains publicly writable; ask a DHIS2 administrator to restrict it.");
}

function isNotFound(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    const candidate = error as { httpStatusCode?: number; status?: number; details?: { httpStatusCode?: number }; message?: string };
    return candidate.httpStatusCode === 404 || candidate.status === 404 || candidate.details?.httpStatusCode === 404;
}
