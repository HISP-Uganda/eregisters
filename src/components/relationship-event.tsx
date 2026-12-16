import { and, eq, not, useLiveSuspenseQuery } from "@tanstack/react-db";
import { Badge, Flex, Tabs, Typography } from "antd";
import React, { Key, useEffect, useRef, useState } from "react";
import { FlattenedEvent, FlattenedTrackedEntity } from "@/schemas";
import { childParts } from "@/utils/newborn-save-block";
import { childVisit, insertChildVisit, visitDateString } from "@/screens/main-event-capture/newborn";
import Relation from "./relation";
import { SyncStatusComp } from "./sync-status-comp";

import {
    getEnrollmentsCollection,
    getEventsCollection,
    getTrackedEntitiesCollection,
} from "@/db/collections";

const RELATIONSHIP_TABS_CLASS = "eregisters-relationship-tabs";
const RELATIONSHIP_TABS_CSS = `
.${RELATIONSHIP_TABS_CLASS} .ant-tabs-nav {
    margin-bottom: 12px !important;
}
.${RELATIONSHIP_TABS_CLASS} .ant-tabs-tab {
    border: 1.5px solid #94a3b8 !important;
    background: #ffffff !important;
    padding: 8px 14px !important;
    margin-right: 6px !important;
    border-radius: 6px 6px 0 0 !important;
    transition: background-color 120ms ease,
        border-color 120ms ease,
        box-shadow 120ms ease,
        transform 120ms ease;
}
.${RELATIONSHIP_TABS_CLASS} .ant-tabs-tab:hover {
    border-color: #a78bfa !important;
    background: #f5f3ff !important;
}
.${RELATIONSHIP_TABS_CLASS} .ant-tabs-tab-active {
    border: 2px solid #7c3aed !important;
    background: #ede9fe !important;
    box-shadow: 0 4px 12px rgba(124, 58, 237, 0.18) !important;
    transform: translateY(-1px);
}
.${RELATIONSHIP_TABS_CLASS} .ant-tabs-tab-active .ant-tabs-tab-btn {
    color: #4c1d95 !important;
}
`;

export default function RelationshipEvent({
    section,
    trackedEntity: tei,
    mainEvent,
    visitDate,
}: {
    section: string;
    trackedEntity: FlattenedTrackedEntity;
    mainEvent: FlattenedEvent;
    /** The visit date on the form, which may not be saved yet. */
    visitDate?: unknown;
}) {
    const [activeKey, setActiveKey] = useState<string>("");
    const trackedEntitiesCollection = getTrackedEntitiesCollection();
    const eventsCollection = getEventsCollection();
    const enrollmentsCollection = getEnrollmentsCollection();

    const { data: children } = useLiveSuspenseQuery((q) =>
        q
            .from({ trackedEntity: trackedEntitiesCollection })
            .where(({ trackedEntity }) =>
                and(
                    eq(trackedEntity.parentEntity, tei.trackedEntity),
                    not(eq(trackedEntity.syncStatus, "deleted")),
                ),
            ),
    );

    const { data: events } = useLiveSuspenseQuery((q) =>
        q
            .from({ event: eventsCollection })
            .where(({ event }) =>
                and(
                    eq(event.parentEvent, mainEvent.event),
                    not(eq(event.syncStatus, "deleted")),
                ),
            ),
    );
    // The children's own enrollments: a child's visit is filed under its own
    // enrollment, not the mother's.
    const { data: childEnrollments } = useLiveSuspenseQuery((q) =>
        q
            .from({ enrollment: enrollmentsCollection })
            .where(({ enrollment }) => not(eq(enrollment.syncStatus, "deleted"))),
    );
    const enrollmentOf = (child: FlattenedTrackedEntity) =>
        childEnrollments.find(
            (enrollment) => enrollment.trackedEntity === child.trackedEntity,
        );

    // The form's visit date first, so the tabs open before the visit is saved.
    const occurredAt =
        visitDateString(visitDate) ?? visitDateString(mainEvent.dataValues?.occurredAt);
    const hasEvent = (child: FlattenedTrackedEntity) =>
        events.some((event) => event.trackedEntity === child.trackedEntity);
    // A child tab can be opened if it already has an event, or if the visit
    // has a date and the child an enrollment so one can be created for it.
    const isSelectable = (child: FlattenedTrackedEntity) =>
        hasEvent(child) || (Boolean(occurredAt) && Boolean(enrollmentOf(child)));

    // Children whose event is being created, so a re-render (or StrictMode's
    // double effect) doesn't insert a second event for the same child.
    const pendingRef = useRef<Set<string>>(new Set());

    const activate = async (key: string) => {
        const currentChild = children.find(
            ({ trackedEntity }) => trackedEntity === key,
        );

        const enrollment = currentChild && enrollmentOf(currentChild);
        if (currentChild && !hasEvent(currentChild)) {
            if (!occurredAt || !enrollment) return;
            if (pendingRef.current.has(key)) return;
            pendingRef.current.add(key);
            try {
                const newEvent = childVisit(
                    enrollment,
                    occurredAt,
                    section === "Maternity" ? "Newborn" : "Postnatal",
                    mainEvent.event,
                );
                // The newborn popup may have added it since this render.
                await insertChildVisit(eventsCollection, newEvent);
            } finally {
                pendingRef.current.delete(key);
            }
        }
        setActiveKey(key);
    };

    // Default to the first openable child tab whenever no valid tab is open
    // (first render, after children are added, or the open child is removed).
    const activeIsValid = children.some(
        (child) => child.trackedEntity === activeKey && isSelectable(child),
    );
    const defaultKey = children.find(isSelectable)?.trackedEntity ?? "";
    useEffect(() => {
        if (activeIsValid || defaultKey === activeKey) return;
        void activate(defaultKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeIsValid, defaultKey, activeKey]);

    if (children.length === 0) {
        return null;
    }

    const onChange = async (key: Key) => {
        await activate(String(key));
    };
    return (
        <Flex vertical gap={8}>
            <style>{RELATIONSHIP_TABS_CSS}</style>
            <Flex align="center" gap={8}>
                <Typography.Title level={4}>
                    Newborns
                </Typography.Title>
                <Badge
                    count={children.length}
                    style={{
                        backgroundColor: "#7c3aed",
                    }}
                />
            </Flex>
            <Tabs
                className={RELATIONSHIP_TABS_CLASS}
                type="card"
                hideAdd
                items={children.map((trackedEntity) => {
                    const { name, dob } = childParts(
                        trackedEntity.attributes,
                    );
                    const isActive =
                        activeKey === trackedEntity.trackedEntity;
                    return {
                        key: trackedEntity.trackedEntity,
                        disabled: !isSelectable(trackedEntity),
                        closeIcon: trackedEntity.syncStatus === "draft",
                        label: (
                            <Flex
                                vertical
                                gap={2}
                                style={{ padding: "2px 4px", minWidth: 160 }}
                            >
                                <Flex align="center" gap={8}>
                                    <Typography.Text
                                        strong
                                        style={{
                                            fontSize: isActive ? 14 : 13,
                                            fontWeight: isActive ? 800 : 600,
                                            color: isActive
                                                ? "#4c1d95"
                                                : "#1f2937",
                                            letterSpacing: isActive
                                                ? 0.2
                                                : undefined,
                                        }}
                                        ellipsis={{ tooltip: name }}
                                    >
                                        {name}
                                    </Typography.Text>
                                    <SyncStatusComp
                                        syncStatus={trackedEntity.syncStatus}
                                    />
                                </Flex>
                                <Typography.Text
                                    style={{
                                        fontSize: 11,
                                        lineHeight: 1.2,
                                        color: isActive ? "#6d28d9" : "#4b5563",
                                        fontWeight: isActive ? 600 : 500,
                                    }}
                                >
                                    {dob}
                                </Typography.Text>
                            </Flex>
                        ),
                        destroyOnHidden: true,
                        children: (
                            <Relation
                                key={trackedEntity.trackedEntity}
                                section={section}
                                mainEvent={mainEvent}
                                trackedEntity={trackedEntity}
                            />
                        ),
                    };
                })}
                onChange={onChange}
                activeKey={activeKey}
            />
        </Flex>
    );
}
