import { optionGroupKey } from "./sqlite/row-adapters/option-groups";
import { optionSetKey } from "./sqlite/row-adapters/option-sets";
import type { OrgUnitRow } from "./sqlite/row-adapters/organisation-units";
import { UNIFORM_METADATA_TABLES } from "./sqlite/schema";
import type { MetadataReadLimit, MetadataStore } from "./metadata-store";
import type {
    CategoryOptionCombo,
    DataElement,
    DataSet,
    FlattenedOptionGroup,
    FlattenedOptionSet,
    Metadata,
    MetadataVersion,
    Program,
    ProgramRule,
    ProgramRuleVariable,
    Resource,
    TrackedEntityAttribute,
} from "@/schemas";
import { measureStartup, timeStartup } from "@/utils/startup-timing";

/**
 * Backend-agnostic equivalents of `src/db/sqlite/metadata-info.ts`/
 * `save-metadata.ts`/`delete-metadata.ts`/`reset-metadata-database.ts`,
 * operating purely through a `MetadataStore` (see `./metadata-store.ts`)
 * instead of a raw SQL `SqlDriver` — the piece that lets
 * `sync-metadata-actors.ts` work against either backend. Mirrors those
 * SQL-only functions' exact per-resource gating and reassembly logic;
 * only the storage calls differ.
 */

const CHECKED_TABLES = [
    "data_elements",
    "tracked_entity_attribute_definitions",
    "program_rules",
    "program_rule_variables",
    "option_groups",
    "option_sets",
    "programs",
    "data_sets",
    "organisation_units",
    "category_option_combos",
] as const;

function keyForRow(table: string, row: { id: string }): string {
    if (table === "option_sets") return optionSetKey(row as FlattenedOptionSet);
    if (table === "option_groups")
        return optionGroupKey(row as FlattenedOptionGroup);
    return row.id;
}

async function clearTable(store: MetadataStore, table: string): Promise<void> {
    await store.clearTable(table);
}

/**
 * Every metadata table the Dexie → SQLite copy carries across
 * (`sqlite/migrate-from-dexie.ts`) —
 * everything the app writes through `MetadataStore` except `sync_state`/
 * `metadata_versions` (single rows, copied separately), `hmis_drafts`
 * (lives in Dexie's MOHRegisterDB on both backends) and `migration_status`
 * (per-backend bookkeeping).
 */
const MIGRATED_METADATA_TABLES = [
    "programs",
    "data_elements",
    "tracked_entity_attribute_definitions",
    "program_indicators",
    "program_rules",
    "program_rule_variables",
    "category_option_combos",
    "data_sets",
    "organisation_units",
    "option_sets",
    "option_groups",
    "ui_config",
    "stage_hierarchy",
    "medicine_unit_config",
] as const;

/**
 * Makes `store`'s migrated metadata tables equal to `tables` (clear, then
 * write), so rows left over from an earlier stay on that backend don't
 * linger. No-op when `tables` holds no metadata at all — an empty source
 * must never wipe the target's metadata.
 */
export async function replaceMetadataTables(
    store: MetadataStore,
    tables: Record<string, unknown[]>,
): Promise<void> {
    const hasAny = MIGRATED_METADATA_TABLES.some(
        (table) => (tables[table]?.length ?? 0) > 0,
    );
    if (!hasAny) return;
    for (const table of MIGRATED_METADATA_TABLES) {
        await clearTable(store, table);
        await store.putRows(
            table,
            (tables[table] ?? []) as { id: string }[],
            (row) => keyForRow(table, row),
        );
    }
}

export type CheckMetadataInfoResult = {
    needsSyncing: boolean;
    hasEmptyTables: boolean;
    wasDatabaseDeleted: boolean;
    metadataVersion: MetadataVersion | undefined;
    syncState: unknown;
    program: Program | undefined;
};

const SAFE_FALLBACK_RESULT: CheckMetadataInfoResult = {
    needsSyncing: true,
    hasEmptyTables: true,
    wasDatabaseDeleted: true,
    metadataVersion: undefined,
    syncState: undefined,
    program: undefined,
};

/** Whether metadata needs syncing, from any backend's `MetadataStore`. */
export async function checkMetadataInfoGeneric(
    store: MetadataStore,
): Promise<CheckMetadataInfoResult> {
    try {
        // Only whether each table has a row — the full metadata is read
        // once, afterwards, by `queryMetadataGeneric`.
        const [tablesHaveRows, metadataVersion, syncState, programs] = await Promise.all([
            store.hasRowsMany
                ? store.hasRowsMany(CHECKED_TABLES)
                : Promise.all(CHECKED_TABLES.map((table) => store.hasRows(table))),
            store.getRow<MetadataVersion>("metadata_versions", "metadata-version"),
            store.getRow("sync_state", "current"),
            readMetadataTables<[Program]>(store, ["programs"], 1).then(([rows]) => rows),
        ]);
        const hasEmptyTables = tablesHaveRows.some((has, index) => {
            if (has) return false;
            const table = CHECKED_TABLES[index];
            if (table === "program_rules") return !metadataVersion?.versions.programRules;
            if (table === "option_sets") return !metadataVersion?.versions.optionSets;
            if (table === "option_groups") return !metadataVersion?.versions.optionGroups;
            return true;
        });
        const wasDatabaseDeleted = !metadataVersion?.lastSync;

        return {
            needsSyncing: hasEmptyTables || wasDatabaseDeleted,
            hasEmptyTables,
            wasDatabaseDeleted,
            metadataVersion,
            syncState,
            program: programs[0],
        };
    } catch {
        return SAFE_FALLBACK_RESULT;
    }
}

/** Keep legacy/test stores compatible while production backends batch reads. */
async function readMetadataTables<T extends object[]>(
    store: MetadataStore,
    tables: { [K in keyof T]: string },
    limit?: MetadataReadLimit,
): Promise<{ [K in keyof T]: T[K][] }> {
    const rows = store.listRowsMany
        ? await store.listRowsMany(tables, limit)
        : await Promise.all(tables.map(async (table) => {
            const rows = await store.listRows(table);
            const tableLimit = typeof limit === "number" ? limit : limit?.[table];
            return tableLimit === undefined ? rows : rows.slice(0, tableLimit);
        }));
    return rows as { [K in keyof T]: T[K][] };
}

function groupByKey<T extends object>(
    rows: T[],
    key: keyof T,
): Map<string, T[]> {
    const map = new Map<string, T[]>();
    for (const row of rows) {
        const groupKey = String(row[key]);
        const bucket = map.get(groupKey) ?? [];
        bucket.push(row);
        map.set(groupKey, bucket);
    }
    return map;
}

export type QueryMetadataInfoResult = {
    dataElements: Map<string, DataElement>;
    trackedEntityAttributes: Map<string, TrackedEntityAttribute>;
    programRules: ProgramRule[];
    programRuleVariables: ProgramRuleVariable[];
    optionGroups: Map<string, FlattenedOptionGroup[]>;
    optionSets: Map<string, FlattenedOptionSet[]>;
    program: Program | undefined;
    dataSets: DataSet[];
    organisationUnits: OrgUnitRow[];
    categoryOptionCombos: CategoryOptionCombo[];
};

/**
 * Loads the metadata the app runs on, from any backend's `MetadataStore`.
 * `organisation_units`'s SQL indexed prefix query
 * (`findOrgUnitsByPathPrefix`) becomes an in-memory
 * filter here — per-device org-unit counts are small (a facility's own
 * tree), so this is a disclosed performance tradeoff, not a correctness
 * gap.
 */
export async function queryMetadataGeneric(
    store: MetadataStore,
    userOrgUnitPath: string,
): Promise<QueryMetadataInfoResult> {
    const [
        dataElements,
        trackedEntityAttributes,
        programRules,
        programRuleVariables,
        optionGroups,
        optionSets,
        programs,
        dataSets,
        categoryOptionCombos,
        organisationUnitsAll,
    ] = await timeStartup("read-metadata", () => readMetadataTables<[
        DataElement, TrackedEntityAttribute, ProgramRule, ProgramRuleVariable,
        FlattenedOptionGroup, FlattenedOptionSet, Program, DataSet,
        CategoryOptionCombo, OrgUnitRow,
    ]>(store, [
        "data_elements", "tracked_entity_attribute_definitions", "program_rules",
        "program_rule_variables", "option_groups", "option_sets", "programs",
        "data_sets", "category_option_combos", "organisation_units",
    ], { programs: 1 }), (tables) => ({ rows: tables.reduce((sum, rows) => sum + rows.length, 0) }));
    const assembleStart = performance.now();

    const organisationUnits = organisationUnitsAll
        .filter((row) => row.path.startsWith(userOrgUnitPath))
        .sort((a, b) => a.path.localeCompare(b.path));

    const dataElementsById = new Map(dataElements.map((de) => [de.id, de]));
    const attributesById = new Map(trackedEntityAttributes.map((ta) => [ta.id, ta]));
    const assembled = {
        dataElements: dataElementsById,
        trackedEntityAttributes: attributesById,
        programRules,
        // Rules compare numeric variables as numbers, so each variable needs
        // its source's value type. Cached variables predate that field.
        programRuleVariables: programRuleVariables.map((variable) => ({
            ...variable,
            valueType: (variable.dataElement && dataElementsById.get(variable.dataElement.id)?.valueType) ??
                (variable.trackedEntityAttribute && attributesById.get(variable.trackedEntityAttribute.id)?.valueType) ??
                variable.valueType,
        })),
        optionGroups: groupByKey(optionGroups, "optionGroup"),
        optionSets: groupByKey(optionSets, "optionSet"),
        program: programs[0],
        dataSets,
        organisationUnits,
        categoryOptionCombos,
    };
    measureStartup("assemble-metadata", assembleStart, {
        organisationUnitsRead: organisationUnitsAll.length,
        organisationUnitsKept: organisationUnits.length,
    });
    return assembled;
}

/** Generic equivalent of `src/db/sqlite/save-metadata.ts`'s `saveMetadata`. */
export async function saveMetadataGeneric(
    store: MetadataStore,
    input: Metadata,
): Promise<void> {
    const succeeded = input.succeededResources ?? new Set<Resource>();
    const wrote = (resource: Resource) =>
        succeeded.size === 0 || succeeded.has(resource);

    const putAll = async <T extends { id: string }>(
        table: string,
        rows: T[],
        key?: (row: T) => string,
    ): Promise<void> => {
        await store.putRows(table, rows, key);
    };

    if (wrote("organisationUnits")) {
        await putAll("organisation_units", input.organisationUnits);
    }
    if (wrote("programs")) {
        await putAll("programs", input.programs);
    }
    if (wrote("dataElements")) {
        await putAll("data_elements", input.dataElements);
    }
    if (wrote("programIndicators")) {
        await putAll("program_indicators", input.programIndicators);
    }
    if (wrote("attributes")) {
        await putAll(
            "tracked_entity_attribute_definitions",
            input.trackedEntityAttributes,
        );
    }
    if (wrote("programRules")) {
        await putAll("program_rules", input.programRules);
    }
    if (wrote("programRuleVariables")) {
        await putAll("program_rule_variables", input.programRuleVariables);
    }
    if (wrote("optionSets")) {
        await putAll("option_sets", input.optionSets, optionSetKey);
    }
    if (wrote("optionGroups")) {
        await putAll("option_groups", input.optionGroups, optionGroupKey);
    }
    if (wrote("dataSets")) {
        await putAll("data_sets", input.dataSets);
    }
    if (wrote("categoryOptionCombos")) {
        await putAll("category_option_combos", input.categoryOptionCombos);
    }
    // Always writes, matching today's unconditional bookkeeping write.
    await putAll("metadata_versions", input.metadataVersion);
}

/** Atomically reconciles the complete child snapshots and the shared checkpoint. */
export async function saveMetadataIncrementalGeneric(
    store: MetadataStore,
    input: Metadata,
): Promise<void> {
    await store.transaction(async (tx) => {
        await tx.clearTable("program_rules");
        await tx.clearTable("option_sets");
        await tx.clearTable("option_groups");
        await saveMetadataGeneric(tx, input);
    });
}

/** Generic equivalent of `src/db/sqlite/delete-metadata.ts`'s `deleteAllMetadata`. */
export async function deleteMetadataForResyncGeneric(
    store: MetadataStore,
    input: Metadata,
): Promise<void> {
    const succeeded = input.succeededResources ?? new Set<Resource>();
    const shouldClear = (resource: Resource) =>
        succeeded.size === 0 || succeeded.has(resource);

    if (shouldClear("organisationUnits")) {
        await clearTable(store, "organisation_units");
    }
    if (shouldClear("programs")) {
        await clearTable(store, "programs");
    }
    if (shouldClear("dataElements")) {
        await clearTable(store, "data_elements");
    }
    if (shouldClear("programIndicators")) {
        await clearTable(store, "program_indicators");
    }
    if (shouldClear("attributes")) {
        await clearTable(store, "tracked_entity_attribute_definitions");
    }
    if (shouldClear("programRules")) {
        await clearTable(store, "program_rules");
    }
    if (shouldClear("programRuleVariables")) {
        await clearTable(store, "program_rule_variables");
    }
    if (shouldClear("optionSets")) {
        await clearTable(store, "option_sets");
    }
    if (shouldClear("optionGroups")) {
        await clearTable(store, "option_groups");
    }
    if (shouldClear("dataSets")) {
        await clearTable(store, "data_sets");
    }
    if (shouldClear("categoryOptionCombos")) {
        await clearTable(store, "category_option_combos");
    }
    // Always runs, matching today's unconditional clear.
    await clearTable(store, "metadata_versions");
}

/**
 * Generic equivalent of `src/db/sqlite/reset-metadata-database.ts`'s
 * `resetMetadataDatabase` — see that file's doc comment for why
 * `hmis_drafts`/`migration_status` are deliberately excluded.
 */
export async function resetMetadataDatabaseGeneric(
    store: MetadataStore,
): Promise<void> {
    const tables = [
        ...UNIFORM_METADATA_TABLES.filter(
            (table) => table !== "hmis_drafts" && table !== "migration_status",
        ),
        "organisation_units",
        "option_sets",
        "option_groups",
    ];
    for (const table of tables) {
        await clearTable(store, table);
    }
}

/**
 * Distinct keys per migrated metadata table — the row count
 * `replaceMetadataTables` should leave in the target (composite-key
 * tables collapse duplicate source rows).
 */
export function distinctMetadataKeys(
    tables: Record<string, unknown[]>,
): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const table of MIGRATED_METADATA_TABLES) {
        const rows = (tables[table] ?? []) as { id: string }[];
        counts[table] = new Set(rows.map((row) => keyForRow(table, row))).size;
    }
    return counts;
}
