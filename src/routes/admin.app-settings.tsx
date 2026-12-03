import { useDataEngine, useDataQuery } from "@dhis2/app-runtime";
import { saveToDataStore } from "@/db/app-data-store";
import { createRoute } from "@tanstack/react-router";
import {
    App,
    Button,
    Divider,
    Flex,
    InputNumber,
    message,
    Select,
    Typography,
} from "antd";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import React, { useEffect, useMemo, useState } from "react";
import { useMetadataStore } from "@/hooks/useMetadataStore";
import { useMetadata } from "@/hooks/useMetadata";
import { useUIConfig } from "@/hooks/useUIConfig";
import { DEFAULT_DATA_PULL_PAGE_SIZE } from "@/schemas";
import { resolveVisitsTodayColumns, visitsTodayColumnChoices } from "@/screens/client-search/visits-today-columns";
import { dateDataElementChoices } from "@/utils/date-validation-reference";
import { AdminRoute } from "./admin";

dayjs.extend(relativeTime);

export const AdminAppSettingsRoute = createRoute({
    getParentRoute: () => AdminRoute,
    path: "/app-settings",
    component: AppSettings,
});

function BroadcastControl({
    title, description, color, loading, timestamp, label, onClick,
}: {
    title: string;
    description: string;
    color: string;
    loading: boolean;
    timestamp?: string;
    label: string;
    onClick: () => void;
}) {
    return <Flex vertical gap={8}>
        <Typography.Text strong>{title}</Typography.Text>
        <Typography.Text type="secondary">{description}</Typography.Text>
        <Flex gap={12} align="center">
            <Button type="primary" loading={loading} onClick={onClick}
                style={{ background: color, borderColor: color }}>
                {label}
            </Button>
            {timestamp && <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Last broadcast: {dayjs(timestamp).fromNow()}
            </Typography.Text>}
        </Flex>
    </Flex>;
}

const USER_ROLES_QUERY = {
    userRoles: { resource: "userRoles", params: { fields: "id,displayName", paging: false, order: "displayName:asc" } },
};

/** Which DHIS2 user roles may verify HMIS reports; none chosen: everyone. */
function ReportVerifiers({
    saved,
    onSave,
}: {
    saved: string[];
    onSave: (roles: string[]) => Promise<void>;
}) {
    const { data, loading, error } = useDataQuery<{
        userRoles: { userRoles: Array<{ id: string; displayName: string }> };
    }>(USER_ROLES_QUERY);
    const [roles, setRoles] = useState<string[]>(saved);
    const [saving, setSaving] = useState(false);
    useEffect(() => setRoles(saved), [saved]);

    const known = data?.userRoles.userRoles ?? [];
    // Keep roles already saved but no longer returned (deleted, or offline) visible by id.
    const options = [
        ...known.map((role) => ({ value: role.id, label: role.displayName })),
        ...saved.filter((id) => !known.some((role) => role.id === id)).map((id) => ({ value: id, label: id })),
    ];

    async function save() {
        setSaving(true);
        try {
            await onSave(roles);
            message.success("Report verifiers saved");
        } catch {
            message.error("Failed to save report verifiers");
        } finally {
            setSaving(false);
        }
    }

    return (
        <Flex vertical gap={8}>
            <Typography.Text strong>Report Verifiers</Typography.Text>
            <Typography.Text type="secondary">
                User roles that may verify HMIS reports, re-submit them and revoke a verification. Others
                can still open reports and enter values, but their verify button is disabled. Leave empty to let everyone
                verify. Users with full authority (ALL) can always verify.
            </Typography.Text>
            {error && (
                <Typography.Text type="danger">Couldn't load user roles from DHIS2: {error.message}</Typography.Text>
            )}
            <Flex gap={12} align="center">
                <Select
                    mode="multiple"
                    allowClear
                    loading={loading}
                    placeholder="Everyone can verify"
                    options={options}
                    value={roles}
                    onChange={setRoles}
                    optionFilterProp="label"
                    style={{ flex: 1, minWidth: 0 }}
                />
                <Button type="primary" loading={saving} onClick={save}>
                    Save
                </Button>
            </Flex>
        </Flex>
    );
}

const NO_ROLES: string[] = [];
const NO_FIELDS: string[] = [];

function VisitsTodayColumnSetting({
    saved,
    choices,
    onSave,
}: {
    saved: string[] | undefined;
    choices: ReturnType<typeof visitsTodayColumnChoices>;
    onSave: (columns: string[]) => Promise<void>;
}) {
    const { message: appMessage } = App.useApp();
    const [selected, setSelected] = useState<string[]>(saved ?? []);
    const [saving, setSaving] = useState(false);
    useEffect(() => setSelected(saved ?? []), [saved]);
    const byKey = new Map(choices.map((choice) => [choice.key, choice]));
    const options = [
        ...choices.map(({ key, label }) => ({ value: key, label })),
        ...selected.filter((key) => !byKey.has(key)).map((key) => ({ value: key, label: `Missing: ${key}` })),
    ];
    const move = (from: number, to: number) => setSelected((current) => {
        const next = [...current];
        [next[from], next[to]] = [next[to], next[from]];
        return next;
    });

    async function save() {
        setSaving(true);
        try {
            await onSave(selected);
            appMessage.success("Visits Today columns saved");
        } catch {
            appMessage.error("Failed to save Visits Today columns");
        } finally {
            setSaving(false);
        }
    }

    return <Flex vertical gap={8}>
        <Typography.Text strong>Visits Today Columns</Typography.Text>
        <Typography.Text type="secondary">
            Choose tracker attributes and data elements from the main visit. The order below is the table order.
            Staff can filter the displayed columns; fields with option sets get option dropdowns.
        </Typography.Text>
        <Select
            mode="multiple"
            allowClear
            showSearch={{ optionFilterProp: "label" }}
            maxTagCount="responsive"
            placeholder="Choose at least one column"
            options={options}
            value={selected}
            onChange={setSelected}
            style={{ width: "100%" }}
        />
        {selected.map((key, index) => <Flex key={key} align="center" gap={8}>
            <Typography.Text style={{ flex: 1 }}>{byKey.get(key)?.label ?? `Missing: ${key}`}</Typography.Text>
            <Button size="small" aria-label={`Move ${key} up`} disabled={index === 0} onClick={() => move(index, index - 1)}>↑</Button>
            <Button size="small" aria-label={`Move ${key} down`} disabled={index === selected.length - 1} onClick={() => move(index, index + 1)}>↓</Button>
        </Flex>)}
        <Button type="primary" loading={saving} disabled={selected.length === 0} onClick={save} style={{ alignSelf: "flex-start" }}>
            Save columns
        </Button>
    </Flex>;
}

function DateFieldSetting({
    title,
    description,
    placeholder,
    saved,
    options,
    onSave,
}: {
    title: string;
    description: string;
    placeholder: string;
    saved: string[];
    options: Array<{ value: string; label: string }>;
    onSave: (fields: string[]) => Promise<void>;
}) {
    const { message: appMessage } = App.useApp();
    const [fields, setFields] = useState(saved);
    const [saving, setSaving] = useState(false);
    useEffect(() => setFields(saved), [saved]);
    const choices = [
        ...options,
        ...saved.filter((id) => !options.some(({ value }) => value === id))
            .map((id) => ({ value: id, label: `Missing: ${id}` })),
    ];

    async function save() {
        setSaving(true);
        try {
            await onSave(fields);
            appMessage.success(`${title} saved`);
        } catch {
            appMessage.error(`Failed to save ${title.toLowerCase()}`);
        } finally {
            setSaving(false);
        }
    }

    return <Flex vertical gap={8}>
        <Typography.Text strong>{title}</Typography.Text>
        <Typography.Text type="secondary">{description}</Typography.Text>
        <Flex gap={12} align="center">
            <Select
                mode="multiple"
                allowClear
                showSearch={{ optionFilterProp: "label" }}
                placeholder={placeholder}
                options={choices}
                value={fields}
                onChange={setFields}
                style={{ flex: 1, minWidth: 0 }}
            />
            <Button type="primary" loading={saving} onClick={save}>Save</Button>
        </Flex>
    </Flex>;
}

function AppSettings() {
    const engine = useDataEngine();
    const metadataStore = useMetadataStore();
    const uiConfig = useUIConfig();
    const metadata = useMetadata();
    const { dataElements } = metadata;
    const [broadcastingApp, setBroadcastingApp] = useState(false);
    const [broadcastingMetadata, setBroadcastingMetadata] = useState(false);
    const [savingPageSize, setSavingPageSize] = useState(false);
    const [pageSize, setPageSize] = useState<number>(
        uiConfig.dataPullPageSize ?? DEFAULT_DATA_PULL_PAGE_SIZE,
    );

    useEffect(() => {
        setPageSize(uiConfig.dataPullPageSize ?? DEFAULT_DATA_PULL_PAGE_SIZE);
    }, [uiConfig.dataPullPageSize]);


    async function saveConfig(patch: Partial<typeof uiConfig>) {
        const updated = { ...uiConfig, ...patch };
        await saveToDataStore(engine, "ui-config", updated);
        await metadataStore.putRow("ui_config", {
            id: "main",
            config: updated,
        });
    }

    async function savePageSize() {
        setSavingPageSize(true);
        try {
            await saveConfig({ dataPullPageSize: pageSize });
            message.success("Data pull page size saved");
        } catch {
            message.error("Failed to save page size");
        } finally {
            setSavingPageSize(false);
        }
    }

    async function broadcast(type: "app" | "metadata") {
        const setter =
            type === "app" ? setBroadcastingApp : setBroadcastingMetadata;
        setter(true);
        try {
            const timestamp = new Date().toISOString();
            const updated = {
                ...uiConfig,
                reloadSignal: {
                    ...uiConfig.reloadSignal,
                    [type]: { timestamp },
                },
            };
            await saveToDataStore(engine, "ui-config", updated);
            // The sending device already runs what it announces: mark the
            // app signal as seen here so the forced update
            // (src/app-update/update-controller.ts) doesn't reload the
            // admin's own app.
            if (type === "app") {
                try {
                    localStorage.setItem("eregisters.lastSeenAppSignal", timestamp);
                } catch {
                    // Unavailable storage: the admin's app reloads too.
                }
            }
            await metadataStore.putRow("ui_config", {
                id: "main",
                config: updated,
            });
            message.success("Broadcast sent");
        } catch {
            message.error("Failed to broadcast signal");
        } finally {
            setter(false);
        }
    }

    const appTs = uiConfig.reloadSignal.app?.timestamp;
    const metadataTs = uiConfig.reloadSignal.metadata?.timestamp;
    const dateFields = dateDataElementChoices(dataElements);
    const autoFillDateFields = dateFields.filter(({ value }) => dataElements.get(value)?.valueType === "DATE");
    const visitsTodayChoices = visitsTodayColumnChoices(metadata);
    const savedVisitsTodayColumns = useMemo(
        () => uiConfig.visitsTodayColumns ?? resolveVisitsTodayColumns(metadata, undefined).map(({ key }) => key),
        [uiConfig.visitsTodayColumns, metadata.program],
    );

    return (
        // Own scroll area: the admin layout's <Content> is a fixed-height
        // flex column with overflow hidden (other admin pages manage their
        // own inner scrolling), which cut this page off on small screens.
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
            <Flex vertical gap={24} style={{ maxWidth: 520 }}>
                <Typography.Title level={4} style={{ margin: 0 }}>
                    App Settings
                </Typography.Title>

                <Flex vertical gap={8}>
                    <Typography.Text strong>Data Pull Page Size</Typography.Text>
                    <Typography.Text type="secondary">
                        Number of tracked entities fetched per page when pulling
                        data from DHIS2. Higher values mean fewer requests but
                        larger payloads. Default is {DEFAULT_DATA_PULL_PAGE_SIZE}.
                    </Typography.Text>
                    <Flex gap={12} align="center">
                        <InputNumber
                            min={1}
                            max={1000}
                            value={pageSize}
                            onChange={(value) =>
                                setPageSize(value ?? DEFAULT_DATA_PULL_PAGE_SIZE)
                            }
                        />
                        <Button
                            type="primary"
                            loading={savingPageSize}
                            onClick={savePageSize}
                        >
                            Save
                        </Button>
                    </Flex>
                </Flex>

                <Divider style={{ margin: 0 }} />

                <ReportVerifiers
                    saved={uiConfig.verifierRoles ?? NO_ROLES}
                    onSave={(verifierRoles) => saveConfig({ verifierRoles })}
                />

                <Divider style={{ margin: 0 }} />

                <DateFieldSetting
                    title="Date Validation Reference"
                    description="Select date fields whose allowed dates should be checked against the event date (occurredAt) instead of today. Future date fields allow dates on or after the event date; other date fields allow dates on or before it. Fields without an event date temporarily use today."
                    placeholder="All date fields use today"
                    saved={uiConfig.dateValidationOccurredAtFields ?? NO_FIELDS}
                    options={dateFields}
                    onSave={(dateValidationOccurredAtFields) => saveConfig({ dateValidationOccurredAtFields })}
                />

                <Divider style={{ margin: 0 }} />

                <DateFieldSetting
                    title="Auto-fill Dates from Event Date"
                    description="Select DATE fields to fill with occurredAt when they are blank. Dates already entered are preserved. DATETIME fields need a time and are not included."
                    placeholder="No fields are auto-filled"
                    saved={uiConfig.dateAutoFillOccurredAtFields ?? NO_FIELDS}
                    options={autoFillDateFields}
                    onSave={(dateAutoFillOccurredAtFields) => saveConfig({ dateAutoFillOccurredAtFields })}
                />

                <Divider style={{ margin: 0 }} />

                <VisitsTodayColumnSetting
                    saved={savedVisitsTodayColumns}
                    choices={visitsTodayChoices}
                    onSave={(visitsTodayColumns) => saveConfig({ visitsTodayColumns })}
                />

                <Divider style={{ margin: 0 }} />

                <BroadcastControl title="Force App Reload"
                    description="Makes every open copy of the app reload within minutes — after a short countdown, and once open forms are saved or closed. Use after deploying a new app version."
                    color="#7c3aed" loading={broadcastingApp} timestamp={appTs}
                    label="Broadcast Reload Request" onClick={() => broadcast("app")} />

                <Divider style={{ margin: 0 }} />

                <BroadcastControl title="Force Metadata Refresh"
                    description="Sends a banner asking all currently-online users to pull the latest metadata from DHIS2. Use after updating program rules or data elements."
                    color="#0ea5e9" loading={broadcastingMetadata} timestamp={metadataTs}
                    label="Broadcast Metadata Refresh" onClick={() => broadcast("metadata")} />
            </Flex>
        </div>
    );
}
