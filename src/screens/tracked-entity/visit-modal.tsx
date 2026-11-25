import { and, eq, not, useLiveSuspenseQuery } from "@tanstack/react-db";
import { Form } from "antd";
import React, { useMemo, useState } from "react";
import { DataModal } from "@/components/data-modal";
import { MainEventCapture } from "@/screens/main-event-capture/main-event-capture";
import { EventRuleAwareForm } from "@/components/rule-aware-form";
import { getEventsCollection, getTrackedEntitiesCollection } from "@/db/collections";
import { useMetadata } from "@/hooks/useMetadata";
import { EventContext } from "@/machines";
import { evaluateEventForSave } from "@/program-rules/save-actions";
import { toRuleEvents } from "@/program-rules/to-rule-events";
import {
    FlattenedEnrollment,
    FlattenedEvent,
    FlattenedTrackedEntity,
    ProgramRuleResult,
} from "@/schemas";
import { cancelDataModal } from "@/utils/record-cascades";
import { newbornFormFields, newbornMissing, showsNewborns } from "@/utils/newborn-save-block";
import { computeSaveBlock } from "@/utils/save-block";
import { saveVisit } from "./actions";
import { MAIN_STAGE, PROGRAM } from "./client";
import { useFormMetadata } from "./use-form-metadata";

/** The add/edit visit form, with the visit stage's program rules. */
export function VisitModal({
    visit,
    isOpen,
    isNew,
    onClose,
    trackedEntity,
    enrollment,
    allEnrollmentEvents,
}: {
    visit: FlattenedEvent | null;
    isOpen: boolean;
    isNew: boolean;
    onClose: () => void;
    trackedEntity: FlattenedTrackedEntity;
    enrollment: FlattenedEnrollment;
    allEnrollmentEvents: FlattenedEvent[];
}) {
    const { ruleEnvironment, orgUnit, programRules, programRuleVariables, program } = useMetadata();
    const { mainStageDataElements, eventMandatoryIds, dataElementLabels } =
        useFormMetadata();
    const [ruleResult, setRuleResult] = useState<ProgramRuleResult | null>(null);

    /** The open visit as stored now, for its sync status. */
    const { data: storedVisit } = useLiveSuspenseQuery(
        (q) =>
            q
                .from({ events: getEventsCollection() })
                .where(({ events }) =>
                    and(
                        eq(events.event, visit?.event),
                        eq(events.orgUnit, orgUnit),
                        not(eq(events.syncStatus, "deleted")),
                    ),
                )
                .findOne(),
        [visit?.event],
    );

    /** The mother's children, shown as newborn tabs on the visit. */
    const { data: children } = useLiveSuspenseQuery(
        (q) =>
            q
                .from({ trackedEntity: getTrackedEntitiesCollection() })
                .where(({ trackedEntity: te }) =>
                    and(
                        eq(te.parentEntity, trackedEntity.trackedEntity),
                        not(eq(te.syncStatus, "deleted")),
                    ),
                ),
        [trackedEntity.trackedEntity],
    );
    /** The newborns' events under this visit (saved as their tabs are filled). */
    const { data: childEvents } = useLiveSuspenseQuery(
        (q) =>
            q
                .from({ events: getEventsCollection() })
                .where(({ events }) =>
                    and(
                        eq(events.parentEvent, visit?.event),
                        not(eq(events.syncStatus, "deleted")),
                    ),
                ),
        [visit?.event],
    );

    const mainStage = program.programStages.find((s) => s.id === MAIN_STAGE);
    const newbornFields = useMemo(() => newbornFormFields(mainStage), [mainStage]);
    const newbornsShown = showsNewborns(mainStage, ruleResult?.hiddenSections ?? []);

    /** Each newborn's missing form or required fields, read from the given rows. */
    const missingForNewborns = (
        kids: FlattenedTrackedEntity[],
        events: FlattenedEvent[],
    ) =>
        newbornMissing({
            children: kids,
            childEvents: events.filter((e) => kids.some((k) => k.trackedEntity === e.trackedEntity)),
            ...newbornFields,
            labels: dataElementLabels,
            evaluate: (event, child) =>
                evaluateEventForSave(
                    event,
                    { programRules, programRuleVariables, ruleEnvironment },
                    child.attributes,
                    getEventsCollection().toArray.filter(
                        (e) => e.trackedEntity === child.trackedEntity && e.syncStatus !== "deleted",
                    ),
                ),
        });

    const newbornBlock = useMemo(
        () => (newbornsShown ? missingForNewborns(children, childEvents) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [newbornsShown, children, childEvents, newbornFields, dataElementLabels, programRules, programRuleVariables, ruleEnvironment],
    );

    return (
        <DataModal<FlattenedEvent>
            open={isOpen}
            status={storedVisit?.syncStatus}
            data={visit}
            onClose={onClose}
            onCancel={() => cancelDataModal(visit!)}
            enrollment={enrollment}
            onSave={async ({ values, complete }) => {
                if (values && visit) {
                    if (newbornsShown) {
                        // Re-read the rows: a newborn tab may have saved since the last render.
                        const latest = missingForNewborns(
                            getTrackedEntitiesCollection().toArray.filter(
                                (te) => te.parentEntity === trackedEntity.trackedEntity && te.syncStatus !== "deleted",
                            ),
                            getEventsCollection().toArray.filter(
                                (e) => e.parentEvent === visit.event && e.syncStatus !== "deleted",
                            ),
                        );
                        if (latest.length) {
                            throw new Error(`Fill: ${latest.map((m) => m.label).join(", ")}`);
                        }
                    }
                    await saveVisit(visit, values, trackedEntity, ruleResult, complete, { programRules, programRuleVariables, ruleEnvironment });
                }
            }}
            title={isNew ? "New Visit" : "Edit Visit"}
            submitButtonText="Save Visit"
            completionFeedback={{ errors: (ruleResult?.completionErrors ?? []).map((m) => m.content), warnings: (ruleResult?.completionWarnings ?? []).map((m) => m.content) }}
            saveBlockFor={(values) => {
                const block = computeSaveBlock({
                    metadataMandatoryIds: ["occurredAt", "mrKZWf2WMIC", ...eventMandatoryIds],
                    ruleMandatoryIds: ruleResult?.mandatoryFields ?? [],
                    hiddenIds: ruleResult?.hiddenFields ?? [],
                    values: { ...(visit?.dataValues ?? {}), ...values },
                    labels: new Map([...dataElementLabels, ["occurredAt", "Visit Date"]]),
                    errors: (ruleResult?.errors ?? []).map((e) => e.content),
                });
                return { ...block, missing: [...block.missing, ...newbornBlock] };
            }}
        >
            {(form) =>
                visit ? (
                    <EventContext.Provider
                        options={{
                            input: {
                            ruleEnvironment,
                                programRules,
                                programRuleVariables,
                                enrollment,
                                event: visit,
                                program: PROGRAM,
                                programStage: MAIN_STAGE,
                                trackedEntity,
                                validDataElements: mainStageDataElements,
                                form,
                                allEnrollmentEvents: toRuleEvents(allEnrollmentEvents),
                            },
                        }}
                    >
                        <EventRuleAwareForm onRuleResult={setRuleResult}>
                            <Form
                                form={form}
                                layout="vertical"
                                preserve={false}
                                initialValues={visit.dataValues}
                            >
                                <MainEventCapture
                                    form={form}
                                    enrollment={enrollment}
                                    trackedEntity={trackedEntity}
                                    mainEvent={visit}
                                />
                            </Form>
                        </EventRuleAwareForm>
                    </EventContext.Provider>
                ) : null
            }
        </DataModal>
    );
}
