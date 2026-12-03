import React, { useEffect, useMemo } from "react";

import { Card, Form, FormInstance } from "antd";
import { useUIConfig } from "@/hooks/useUIConfig";
import { useMedicineUnitConfig } from "@/hooks/useMedicineUnitConfig";
import { useMetadata } from "@/hooks/useMetadata";
import { useDateOccurredAtAutofill } from "@/hooks/useDateOccurredAtAutofill";
import { buildMedicineUnitRuntime } from "@/medicine-units/autofill";
import { EventContext } from "@/machines";
import { ProgramStage } from "@/schemas";
import { buildCurrentDataElements } from "@/utils/form-fields";
import { DataElementRenderer } from "./data-element-renderer";
import { SubsectionGroups } from "./subsection-groups";

export default function ProgramStageForm({
    form,
    programStage,
    referenceDate,
}: {
    form: FormInstance;
    programStage: ProgramStage;
    referenceDate?: unknown;
}) {
    const eventActor = EventContext.useActorRef();
    const ruleResult = EventContext.useSelector((a) => a.context.ruleResult);
    const currentDataElements = buildCurrentDataElements(programStage);
    const uiConfig = useUIConfig();
    const medicineUnitConfig = useMedicineUnitConfig();
    const { dataElements, optionSets, optionGroups } = useMetadata();
    useDateOccurredAtAutofill(form, referenceDate);
    const medicineUnit = useMemo(() =>
        programStage.id === "DA0Yt3V16AN"
            ? buildMedicineUnitRuntime(medicineUnitConfig, programStage, dataElements, optionSets, optionGroups)
            : undefined,
    [medicineUnitConfig, programStage, dataElements, optionSets, optionGroups]);

    const specimenType = Form.useWatch("kTslIUl8qja", form);
    const onFieldChange = (dataElement: string, value: any) => {
        eventActor.send({
            type: "FIELD_CHANGED",
            changedFieldId: dataElement,
            medicineUnit,
            formData: {
                ...form.getFieldsValue(),
                [dataElement]: value,
            },
        });
    };

    useEffect(() => {
        eventActor.send({
            type: "FIELD_CHANGED",
            formData: {
                ...form.getFieldsValue(),
                kTslIUl8qja: specimenType,
            },
        });
    }, [specimenType]);

    return (
        <Card>
            {programStage.programStageSections.flatMap((section) => {
                if (ruleResult.hiddenSections.includes(section.id)) return [];
                return (
                    <SubsectionGroups
                        key={section.id}
                        items={section.dataElements}
                        subsections={uiConfig.subsections[section.id]}
                        formLayout={uiConfig.formLayouts?.[section.id]}
                        hiddenFields={ruleResult.hiddenFields}
                        getId={(de) => de.id}
                        sectionKey={section.id}
                        renderElement={(dataElement, groupLength) => (
                            <DataElementRenderer
                                key={dataElement.id}
                                dataElementId={dataElement.id}
                                currentDataElements={currentDataElements}
                                ruleResult={ruleResult}
                                sectionLength={groupLength}
                                form={form}
                                onFieldChange={onFieldChange}
                                referenceDate={referenceDate}
                                useOccurredAtReference={uiConfig.dateValidationOccurredAtFields?.includes(dataElement.id)}
                            />
                        )}
                    />
                );
            })}
        </Card>
    );
}
