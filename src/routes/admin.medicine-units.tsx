import { useDataEngine } from "@dhis2/app-runtime";
import { createRoute } from "@tanstack/react-router";
import { Alert, App, Button, Checkbox, Flex, Input, Select, Typography } from "antd";
import React, { useEffect, useMemo, useState } from "react";
import { useMetadata } from "@/hooks/useMetadata";
import { useMetadataStore } from "@/hooks/useMetadataStore";
import { useMedicineUnitConfig } from "@/hooks/useMedicineUnitConfig";
import { useUnsavedWork } from "@/app-update/unsaved-work";
import {
    assignMedicines,
    removeMedicineAssignments,
    validateMedicineUnitConfig,
    type MedicineUnitConfig,
} from "@/medicine-units/config";
import { saveMedicineUnitConfig } from "@/medicine-units/save";
import { stageFieldChoices } from "@/medicine-units/field-choices";
import { AdminRoute } from "./admin";

export const AdminMedicineUnitsRoute = createRoute({
    getParentRoute: () => AdminRoute,
    path: "/medicine-units",
    component: MedicineUnits,
});

const STAGE_ID = "DA0Yt3V16AN";
const PAGE_SIZE = 100;

function MedicineUnits() {
    const { message } = App.useApp();
    const engine = useDataEngine();
    const store = useMetadataStore();
    const saved = useMedicineUnitConfig();
    const { program, dataElements, optionSets, programRules } = useMetadata();
    const stage = program.programStages.find(({ id }) => id === STAGE_ID);
    const [draft, setDraft] = useState<MedicineUnitConfig>(saved);
    const [dirty, setDirty] = useState(false);
    const [saving, setSaving] = useState(false);
    const [unit, setUnit] = useState("");
    const [search, setSearch] = useState("");
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<string[]>([]);
    const [assignmentPickerKey, setAssignmentPickerKey] = useState(0);
    useUnsavedWork(dirty, "unsaved medicine dispensing units");
    useEffect(() => { if (!dirty) setDraft(saved); }, [saved, dirty]);

    const update = (patch: Partial<MedicineUnitConfig>) => {
        setDraft((previous) => ({ ...previous, ...patch }));
        if ("medicineOptionSetId" in patch || "unitOptionSetId" in patch) {
            setSelected([]);
            setUnit("");
            setPage(0);
        }
        setDirty(true);
    };
    const medicineOptions = optionSets.get(draft.medicineOptionSetId) ?? [];
    const unitOptions = optionSets.get(draft.unitOptionSetId) ?? [];
    const optionSetChoices = [...optionSets.entries()]
        .map(([id, options]) => ({ value: id, label: `${options[0]?.optionSetName || id} (${id})` }))
        .sort((a, b) => a.label.localeCompare(b.label));
    const fieldChoices = (setId: string) => stageFieldChoices(stage, dataElements, setId);
    const choicesWithMissing = (choices: Array<{ value: string; label: string }>, current: string) =>
        current && !choices.some(({ value }) => value === current)
            ? [{ value: current, label: `Missing: ${current}` }, ...choices]
            : choices;

    const errors = stage ? validateMedicineUnitConfig(draft, stage, dataElements, optionSets) : ["Medicines and Supplies stage is missing."];
    const ruleWarnings = programRules.filter((rule) => rule.programRuleActions.some((action) =>
        action.dataElement?.id === draft.unitDataElementId &&
        (action.programRuleActionType === "ASSIGN" || action.programRuleActionType === "HIDEFIELD"),
    ));
    const filtered = useMemo(() => medicineOptions.filter(({ name, code }) =>
        `${name} ${code}`.toLowerCase().includes(search.toLowerCase().trim()) &&
        (unit === "__unassigned__" ? !draft.assignments[code] : !unit || draft.assignments[code] === unit),
    ), [medicineOptions, search, unit, draft.assignments]);
    const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
    const unitCounts = new Map<string, number>();
    for (const code of Object.values(draft.assignments)) unitCounts.set(code, (unitCounts.get(code) ?? 0) + 1);
    const knownMedicines = new Set(medicineOptions.map(({ code }) => code));
    const missingMedicines = Object.keys(draft.assignments).filter((code) => !knownMedicines.has(code));

    const assign = (codes: string[], target: string) => {
        setDraft((previous) => assignMedicines(previous, codes, target));
        setDirty(true);
        setSelected([]);
        setAssignmentPickerKey((previous) => previous + 1);
    };
    const remove = (codes: string[]) => {
        setDraft((previous) => removeMedicineAssignments(previous, codes));
        setDirty(true);
        setSelected([]);
    };
    const save = async () => {
        if (errors.length) return;
        setSaving(true);
        try {
            const next = await saveMedicineUnitConfig(engine, store, saved.revision, draft);
            setDraft(next);
            setDirty(false);
            message.success("Medicine dispensing units saved");
        } catch (error) {
            message.error(error instanceof Error ? error.message : "Could not save medicine dispensing units");
        } finally { setSaving(false); }
    };

    return <Flex vertical gap={16} style={{ overflow: "auto", width: "100%" }}>
        <Flex align="center" justify="space-between">
            <Typography.Title level={4} style={{ margin: 0 }}>Medicine dispensing units</Typography.Title>
            <Button type="primary" onClick={save} loading={saving} disabled={!dirty || errors.length > 0}>Save mapping</Button>
        </Flex>
        <Typography.Text type="secondary">Choose the option sets and their Medicines and Supplies fields, then assign only the medicines that differ from the default unit. Fields using another option set are shown for reference; the selected field must match before saving.</Typography.Text>
        <Flex gap={12} wrap>
            <Field label="Medicine option set" value={draft.medicineOptionSetId} options={choicesWithMissing(optionSetChoices, draft.medicineOptionSetId)} onChange={(medicineOptionSetId) => update({ programStageId: STAGE_ID, medicineOptionSetId, medicineDataElementId: "" })} />
            <Field label="Medicine data element" value={draft.medicineDataElementId} options={choicesWithMissing(fieldChoices(draft.medicineOptionSetId), draft.medicineDataElementId)} onChange={(medicineDataElementId) => update({ medicineDataElementId })} />
            <Field label="Unit option set" value={draft.unitOptionSetId} options={choicesWithMissing(optionSetChoices, draft.unitOptionSetId)} onChange={(unitOptionSetId) => update({ programStageId: STAGE_ID, unitOptionSetId, unitDataElementId: "" })} />
            <Field label="Unit data element" value={draft.unitDataElementId} options={choicesWithMissing(fieldChoices(draft.unitOptionSetId), draft.unitDataElementId)} onChange={(unitDataElementId) => update({ unitDataElementId })} />
            <Field label="Default unit" value={draft.defaultUnitCode ?? ""} options={choicesWithMissing(unitOptions.map(({ code, name }) => ({ value: code, label: name })), draft.defaultUnitCode ?? "")} allowClear onChange={(defaultUnitCode) => update({ defaultUnitCode: defaultUnitCode || undefined })} />
        </Flex>
        {errors.length > 0 && <Alert type="error" showIcon title="Configuration needs attention" description={<ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>} />}
        {stage && stage.programStageDataElements.length === 0 && <Alert type="warning" showIcon title="No Medicines and Supplies fields are present in the cached program metadata. Sync metadata and reload this page." />}
        {ruleWarnings.length > 0 && <Alert type="warning" showIcon title={`${ruleWarnings.length} program rule(s) assign or hide the unit field; this may override or prevent the selected value.`} />}
        {missingMedicines.length > 0 && <Alert type="warning" showIcon title="Assignments for missing medicine options" description={<Flex vertical gap={4}>{missingMedicines.map((code) => <Flex key={code} align="center" gap={8}><Typography.Text>{code} → {draft.assignments[code]}</Typography.Text><Button size="small" onClick={() => remove([code])}>Remove exception</Button></Flex>)}</Flex>} />}
        <Flex gap={16} style={{ minHeight: 400 }}>
            <Flex vertical style={{ width: 220, flexShrink: 0, borderRight: "1px solid #eee", paddingRight: 12, overflowY: "auto" }}>
                <Button type={unit === "" ? "primary" : "text"} onClick={() => { setUnit(""); setPage(0); }}>All medicines ({medicineOptions.length})</Button>
                <Button type={unit === "__unassigned__" ? "primary" : "text"} onClick={() => { setUnit("__unassigned__"); setPage(0); }}>No exception ({medicineOptions.length - Object.keys(draft.assignments).length})</Button>
                {unitOptions.map(({ code, name }) => <Button key={code} type={unit === code ? "primary" : "text"} style={{ textAlign: "left" }} onClick={() => { setUnit(code); setPage(0); }}>{name} ({unitCounts.get(code) ?? 0})</Button>)}
            </Flex>
            <Flex vertical gap={12} style={{ flex: 1, minWidth: 0 }}>
                <Input.Search placeholder="Search medicines by name or code" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} allowClear />
                <Typography.Text type="secondary">{filtered.length} medicines shown in this view. Select medicines, then assign or remove their explicit unit.</Typography.Text>
                <Flex gap={8} wrap>
                    <Select key={assignmentPickerKey} showSearch={{ optionFilterProp: "label" }} placeholder="Assign selected to unit" style={{ width: 240 }} options={unitOptions.map(({ code, name }) => ({ value: code, label: name }))} onChange={(code) => { if (code) assign(selected, code); }} disabled={!selected.length} />
                    <Button disabled={!selected.length} onClick={() => remove(selected)}>Remove exception</Button>
                    <Button disabled={!visible.length} onClick={() => setSelected((previous) => [...new Set([...previous, ...visible.map(({ code }) => code)])])}>Select this page</Button>
                    <Button disabled={!filtered.length} onClick={() => setSelected((previous) => [...new Set([...previous, ...filtered.map(({ code }) => code)])])}>Select all filtered ({filtered.length})</Button>
                    <Button disabled={!selected.length} onClick={() => setSelected([])}>Clear selection ({selected.length})</Button>
                </Flex>
                <div style={{ maxHeight: 410, overflowY: "auto", border: "1px solid #eee", borderRadius: 6 }}>
                    {visible.map(({ code, name }) => <Flex key={code} gap={8} align="center" style={{ padding: "7px 12px", borderBottom: "1px solid #f5f5f5" }}>
                        <Checkbox checked={selected.includes(code)} onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, code] : previous.filter((item) => item !== code))} />
                        <span style={{ flex: 1 }}>{name} <Typography.Text type="secondary">({code})</Typography.Text></span>
                        <Typography.Text type="secondary">{unitOptions.find((item) => item.code === draft.assignments[code])?.name ?? (draft.assignments[code] ? `Missing: ${draft.assignments[code]}` : draft.defaultUnitCode ? "Default" : "Unconfigured")}</Typography.Text>
                    </Flex>)}
                </div>
                <Flex gap={8} align="center"><Button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><Typography.Text>Page {page + 1} of {Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))}</Typography.Text><Button disabled={(page + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage(page + 1)}>Next</Button></Flex>
            </Flex>
        </Flex>
    </Flex>;
}

function Field({ label, value, options, onChange, allowClear = false }: {
    label: string; value: string; options: Array<{ value: string; label: string }>;
    onChange: (value: string) => void; allowClear?: boolean;
}) {
    return <Flex vertical gap={4} style={{ minWidth: 210 }}><Typography.Text strong>{label}</Typography.Text><Select showSearch={{ optionFilterProp: "label" }} allowClear={allowClear} value={value || undefined} placeholder={`Select ${label.toLowerCase()}`} options={options} onChange={(next) => onChange(next ?? "")} /></Flex>;
}
