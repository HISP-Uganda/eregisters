import { Button, Flex, Input } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { FilterDropdownProps } from "antd/es/table/interface";
import dayjs from "dayjs";
import React from "react";
import type { useMetadata } from "@/hooks/useMetadata";
import { FlattenedTrackedEntity, TrackedEntityAttribute } from "@/schemas";
import { CLIENT_LIST_COLORS, type LastVisits } from "./client-lists";
import { visitsTodayDisplayValue, visitsTodayRawValue, type VisitsTodayColumnChoice, type VisitsTodayFilters } from "./visits-today-columns";

function TextColumnFilter({ selectedKeys, setSelectedKeys, confirm, clearFilters }: FilterDropdownProps) {
    const value = String(selectedKeys[0] ?? "");
    return <Flex vertical gap={8} style={{ padding: 8, minWidth: 220 }} onKeyDown={(event) => event.stopPropagation()}>
        <Input
            aria-label="Search column values"
            autoFocus
            allowClear
            placeholder="Search values"
            value={value}
            onChange={(event) => setSelectedKeys(event.target.value.trim() ? [event.target.value] : [])}
            onPressEnter={() => confirm({ closeDropdown: true })}
        />
        <Flex gap={8}>
            <Button size="small" type="primary" onClick={() => confirm({ closeDropdown: true })}>Apply</Button>
            <Button size="small" onClick={() => clearFilters?.({ confirm: true, closeDropdown: true })}>Reset</Button>
        </Flex>
    </Flex>;
}

/** Not an attribute: which facility registered the client. */
const REGISTERING_FACILITY = {
    displayInList: true,
    displayFormName: "Registering Facility",
    name: "Registering Facility",
    id: "registeringFacility",
    valueType: "TEXT",
    optionSetValue: false,
    generated: false,
    unique: false,
    pattern: "",
    confidential: false,
};

type Listed = Pick<TrackedEntityAttribute, "id" | "name" | "displayFormName"> & { displayInList?: boolean };

function column(attribute: Listed, orgUnit: string, orgUnitName: string | undefined) {
    const title = attribute.displayFormName || attribute.name;
    switch (attribute.id) {
        case "registeringFacility":
            return {
                title,
                key: attribute.id,
                render: (record: FlattenedTrackedEntity) => (record.orgUnit === orgUnit ? orgUnitName : "N/A"),
            };
        case "oTI0DLitzFY":
            // The village is stored as "Name (Village)"; the list shows the part in brackets.
            return {
                title,
                key: attribute.id,
                dataIndex: ["attributes", "oTI0DLitzFY"],
                render: (text: unknown) => String(text).split("(")[1]?.replace(")", ""),
            };
        default:
            return { title, dataIndex: ["attributes", attribute.id], key: attribute.id };
    }
}

/**
 * The results table's columns: Last Visit (pinned left), the program's
 * list attributes, then the registering facility.
 */
export function clientColumns(
    {
        program,
        trackedEntityAttributes,
        orgUnit,
        orgUnitName,
    }: Pick<ReturnType<typeof useMetadata>, "program" | "trackedEntityAttributes" | "orgUnit" | "orgUnitName">,
    lastVisits: LastVisits,
): ColumnsType<FlattenedTrackedEntity> {
    const listed: Listed[] = [
        ...program.programTrackedEntityAttributes.map(({ trackedEntityAttribute: { id }, ...rest }) => ({
            ...rest,
            ...trackedEntityAttributes.get(id)!,
        })),
        REGISTERING_FACILITY,
    ];
    const lastVisit = {
        title: "Last Visit",
        key: "lastVisit",
        fixed: "left" as const,
        // Today's visits in the Visits Today card's colour, so they stand out.
        onCell: (record: FlattenedTrackedEntity) => {
            const latest = lastVisits.get(record.trackedEntity);
            return latest && dayjs(latest.at).isSame(dayjs(), "day")
                ? { style: { color: CLIENT_LIST_COLORS.visitsToday, fontWeight: 500 } }
                : {};
        },
        render: (record: FlattenedTrackedEntity) => {
            const latest = lastVisits.get(record.trackedEntity);
            return latest ? dayjs(latest.date).format("YYYY-MM-DD HH:mm") : "—";
        },
    };
    return [lastVisit, ...listed.filter((a) => a.displayInList).map((a) => column(a, orgUnit, orgUnitName))];
}

/** The admin-selected Visits Today columns, in their saved order. */
export function visitsTodayColumns(
    choices: VisitsTodayColumnChoice[],
    metadata: ReturnType<typeof useMetadata>,
    lastVisits: LastVisits,
    visitValues: Map<string, Record<string, unknown>>,
    filters: VisitsTodayFilters,
): ColumnsType<FlattenedTrackedEntity> {
    return choices.map((choice, index) => ({
        title: choice.title,
        key: choice.key,
        filteredValue: filters[choice.key]?.length ? filters[choice.key] : null,
        ...(choice.optionSetId ? {
            filters: choice.options.map(({ id, name }) => ({ value: id, text: name })),
            filterMultiple: true,
            filterSearch: true,
        } : {
            filterDropdown: (props: FilterDropdownProps) => <TextColumnFilter {...props} />,
            filterOnClose: false,
        }),
        fixed: choice.key === "system:lastVisit" && index === 0 ? "left" as const : undefined,
        onCell: choice.key === "system:lastVisit" ? (client: FlattenedTrackedEntity) => {
            const latest = lastVisits.get(client.trackedEntity);
            return latest && dayjs(latest.at).isSame(dayjs(), "day")
                ? { style: { color: CLIENT_LIST_COLORS.visitsToday, fontWeight: 500 } }
                : {};
        } : undefined,
        render: (_: unknown, client: FlattenedTrackedEntity) => {
            const value = visitsTodayDisplayValue(
                choice,
                visitsTodayRawValue(choice, client, lastVisits, visitValues, metadata),
            );
            return value || (choice.key === "system:lastVisit" || choice.key.startsWith("dataElement:") ? "—" : "");
        },
    }));
}
