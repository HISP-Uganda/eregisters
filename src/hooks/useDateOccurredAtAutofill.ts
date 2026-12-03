import { FormInstance } from "antd";
import { useEffect, useMemo } from "react";
import { EventContext } from "@/machines";
import { dateAutofillPatch, eligibleDateAutofillIds } from "@/utils/date-occurred-at-autofill";
import { useMetadata } from "./useMetadata";
import { useUIConfig } from "./useUIConfig";

/** Fill eligible blank fields once their event date and configuration are available. */
export function useDateOccurredAtAutofill(form: FormInstance, referenceDate?: unknown): void {
    const eventActor = EventContext.useActorRef();
    const eventFields = EventContext.useSelector((state) => state.context.validDataElements);
    const { dataElements } = useMetadata();
    const { dateAutoFillOccurredAtFields } = useUIConfig();
    const fieldIds = useMemo(
        () => eligibleDateAutofillIds(dateAutoFillOccurredAtFields, eventFields, dataElements),
        [dateAutoFillOccurredAtFields, eventFields, dataElements],
    );

    useEffect(() => {
        eventActor.send({ type: "SET_AUTO_FILL_DATE_IDS", fieldIds });
    }, [eventActor, fieldIds]);

    useEffect(() => {
        if (!fieldIds.length) return;
        const values = {
            ...eventActor.getSnapshot().context.formData,
            ...form.getFieldsValue(true),
            ...(referenceDate === undefined || referenceDate === null || referenceDate === ""
                ? {}
                : { occurredAt: referenceDate }),
        };
        const visibleIds = fieldIds.filter((id) =>
            !eventActor.getSnapshot().context.ruleResult.hiddenFields.includes(id),
        );
        if (!Object.keys(dateAutofillPatch(values, visibleIds)).length) return;
        eventActor.send({
            type: "FIELD_CHANGED",
            formData: { occurredAt: values.occurredAt },
            autoFillDateIds: visibleIds,
        });
    }, [eventActor, form, referenceDate, fieldIds]);
}
