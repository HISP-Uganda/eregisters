import { DownOutlined, FilterOutlined, PushpinFilled, UpOutlined } from "@ant-design/icons";
import { Button, ConfigProvider, DatePicker, Form, Select } from "antd";
import dayjs, { Dayjs } from "dayjs";
import React from "react";
import PeriodPicker from "@/components/period-picker";
import type { Program, StagePair } from "@/schemas";
import {
	currentPeriodId,
	periodBounds,
	type DhisPeriodType,
} from "@/utils/periods";

const { RangePicker } = DatePicker;

type AnalyticsRangeType =
	| "custom"
	| "Yearly"
	| "Quarterly"
	| "Monthly"
	| "Weekly";

export interface AnalyticsFilters {
	programId: string;
	selectedStageId: string;
	childStageIds: string[];
	/** Selected Service Type codes (same vocabulary as the main event's
	 * Service Type field). Only meaningful — and only shown in the filter
	 * bar — when the selected stage has configured child stages; see
	 * `serviceTypeOptions` below. */
	serviceTypes: string[];
	startDate: string;
	endDate: string;
	/** "custom" uses startDate/endDate directly via the range picker; the
	 * other values drive a single-period picker whose bounds overwrite
	 * startDate/endDate whenever a period is chosen. */
	rangeType: AnalyticsRangeType;
	/** The selected DHIS2 period id when `rangeType !== "custom"`. */
	periodId?: string;
}

const RANGE_TYPE_OPTIONS: { value: AnalyticsRangeType; label: string }[] = [
	{ value: "custom", label: "Custom range" },
	{ value: "Yearly", label: "Year" },
	{ value: "Quarterly", label: "Quarter" },
	{ value: "Monthly", label: "Month" },
	{ value: "Weekly", label: "Week" },
];

function legalChildrenOf(stageId: string, pairs: StagePair[]) {
	return pairs
		.filter((p) => p.parentStageId === stageId)
		.map((p) => p.childStageId);
}

function legalParentsOf(stageId: string, pairs: StagePair[]) {
	return pairs
		.filter((p) => p.childStageId === stageId)
		.map((p) => p.parentStageId);
}

function describeRole(
	stageId: string,
	pairs: StagePair[],
	stageName: (id: string) => string | undefined,
) {
	const children = legalChildrenOf(stageId, pairs);
	const parents = legalParentsOf(stageId, pairs);
	const parts: string[] = [];
	if (parents.length > 0) {
		parts.push(
			`child of ${parents.map((id) => stageName(id) ?? id).join(", ")}`,
		);
	}
	if (children.length > 0) {
		parts.push(`parent of ${children.length} stage(s)`);
	}
	return parts.length > 0 ? ` — ${parts.join(", ")}` : "";
}

export function AnalyticsFilterBar({
	program,
	pairs,
	filters,
	onChange,
	serviceTypeOptions,
	onExpandedChange,
}: {
	program: Program;
	pairs: StagePair[];
	filters: AnalyticsFilters;
	onChange: (filters: AnalyticsFilters) => void;
	/** Service Type options (same optionSet the main event capture form
	 * uses). The filter field itself only shows when the selected stage
	 * has configured child stages — see `childStageIdsForSelectedStage`. */
	serviceTypeOptions: Array<{ code: string; name: string }>;
	onExpandedChange?: (expanded: boolean) => void;
}) {
	const fieldsRef = React.useRef<HTMLDivElement>(null);
	const [hovered, setHovered] = React.useState(false);
	const [pinned, setPinned] = React.useState(false);
	const expanded = hovered || pinned;
	React.useEffect(() => onExpandedChange?.(expanded), [expanded, onExpandedChange]);
	const selectedStage = program.programStages.find(
		(stage) => stage.id === filters.selectedStageId,
	);
	const periodSummary = filters.startDate && filters.endDate
		? `${filters.startDate} – ${filters.endDate}`
		: "Choose period";
	const extraSelections = [
		filters.childStageIds.length > 0 && `${filters.childStageIds.length} related stage${filters.childStageIds.length === 1 ? "" : "s"}`,
		filters.serviceTypes.length > 0 && `${filters.serviceTypes.length} service type${filters.serviceTypes.length === 1 ? "" : "s"}`,
	].filter(Boolean);
	const summary = [selectedStage?.name ?? "Choose stage", periodSummary, ...extraSelections].join(" · ");
	const childStageIdsForSelectedStage = legalChildrenOf(
		filters.selectedStageId,
		pairs,
	);

	return (
		<div
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			onKeyDownCapture={(event) => {
				if (event.key === "Escape") {
					setPinned(false);
					setHovered(false);
				}
			}}
			style={{ border: "1px solid #d9d9d9", borderRadius: 8, padding: expanded ? 12 : "4px 8px" }}
		>
			<Button
				type="text"
				icon={<FilterOutlined />}
				title={pinned ? "Click to collapse filters" : "Hover to preview filters; click to keep them open"}
				aria-expanded={expanded}
				aria-controls="analytics-filter-fields"
				onClick={() => {
					setPinned(!pinned);
					if (pinned) setHovered(false);
				}}
				style={{ width: "100%", justifyContent: "flex-start", textAlign: "left", paddingInline: 4 }}
			>
				<span style={{ fontWeight: 600 }}>Filters</span>
				<span style={{ marginLeft: 8, color: "#595959", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: "1 1 auto" }}>{summary}</span>
				<span style={{ marginLeft: "auto", flexShrink: 0 }}>{pinned ? <PushpinFilled /> : expanded ? <UpOutlined /> : <DownOutlined />}</span>
			</Button>
			<ConfigProvider getPopupContainer={() => fieldsRef.current ?? document.body}>
			<div
				ref={fieldsRef}
				id="analytics-filter-fields"
				hidden={!expanded}
				style={{ display: expanded ? "grid" : "none", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))", gap: 12, paddingTop: 12, position: "relative" }}
			>
			<Form.Item
				label="Program"
				layout="vertical"
				style={{ margin: 0, padding: 0, minWidth: 0 }}
			>
				<Select
					style={{ width: "100%" }}
					value={filters.programId}
					options={[{ value: program.id, label: program.name }]}
					onChange={(programId) =>
						onChange({ ...filters, programId })
					}
				/>
			</Form.Item>
			<Form.Item
				label="Main Program Stage"
				layout="vertical"
				style={{ margin: 0, padding: 0, minWidth: 0 }}
			>
				<Select
					style={{ width: "100%" }}
					value={filters.selectedStageId || undefined}
					placeholder="Stage"
					options={program.programStages.map((stage) => ({
						value: stage.id,
						label: `${stage.name}${describeRole(
							stage.id,
							pairs,
							(id) =>
								program.programStages.find((s) => s.id === id)
									?.name,
						)}`,
					}))}
					onChange={(selectedStageId) =>
						onChange({
							...filters,
							selectedStageId,
							childStageIds: [],
							serviceTypes: [],
						})
					}
				/>
			</Form.Item>
			{childStageIdsForSelectedStage.length > 0 && (
				<Form.Item
					label="Include related stages"
					layout="vertical"
					style={{ margin: 0, padding: 0, minWidth: 0 }}
				>
					<Select
						mode="multiple"
						style={{ width: "100%" }}
						value={filters.childStageIds}
						placeholder="Related stages"
						options={childStageIdsForSelectedStage.map((id) => ({
							value: id,
							label:
								program.programStages.find((s) => s.id === id)
									?.name ?? id,
						}))}
						onChange={(childStageIds) =>
							onChange({ ...filters, childStageIds })
						}
					/>
				</Form.Item>
			)}
			{childStageIdsForSelectedStage.length > 0 && (
				<Form.Item
					label="Service Type"
					layout="vertical"
					style={{ margin: 0, padding: 0, minWidth: 0 }}
				>
					<Select
						mode="multiple"
						style={{ width: "100%" }}
						value={filters.serviceTypes}
						placeholder="All services"
						allowClear
						options={serviceTypeOptions.map((o) => ({
							value: o.code,
							label: o.name,
						}))}
						onChange={(serviceTypes) =>
							onChange({ ...filters, serviceTypes })
						}
					/>
				</Form.Item>
			)}
			<Form.Item
				label="Period Type"
				layout="vertical"
				style={{ margin: 0, padding: 0, minWidth: 0 }}
			>
				<Select
					style={{ width: "100%" }}
					value={filters.rangeType}
					options={RANGE_TYPE_OPTIONS}
					onChange={(rangeType: AnalyticsRangeType) => {
						if (rangeType === "custom") {
							onChange({ ...filters, rangeType });
							return;
						}
						const periodId = currentPeriodId(rangeType);
						const bounds = periodBounds(periodId);
						onChange({
							...filters,
							rangeType,
							periodId,
							startDate: bounds
								? bounds.start.format("YYYY-MM-DD")
								: filters.startDate,
							endDate: bounds
								? bounds.end.format("YYYY-MM-DD")
								: filters.endDate,
						});
					}}
				/>
			</Form.Item>

			<Form.Item
				label="Period"
				layout="vertical"
				style={{ margin: 0, padding: 0, minWidth: 0 }}
			>
				{filters.rangeType === "custom" ? (
					<RangePicker
						style={{ width: "100%" }}
						placeholder={["Start date", "End date"]}
						value={
							filters.startDate && filters.endDate
								? [
									dayjs(filters.startDate),
									dayjs(filters.endDate),
								]
								: [null, null]
						}
						onChange={(range) => {
							const [start, end] = range ?? [];
							onChange({
								...filters,
								startDate: formatDate(start, filters.startDate),
								endDate: formatDate(end, filters.endDate),
							});
						}}
					/>
				) : (
					<PeriodPicker
						fullWidth
						periodType={filters.rangeType as DhisPeriodType}
						value={filters.periodId}
						allowFuture
						onChange={(periodId) => {
							if (!periodId) return;
							const bounds = periodBounds(periodId);
							onChange({
								...filters,
								periodId,
								startDate: bounds
									? bounds.start.format("YYYY-MM-DD")
									: filters.startDate,
								endDate: bounds
									? bounds.end.format("YYYY-MM-DD")
									: filters.endDate,
							});
						}}
					/>
				)}
			</Form.Item>
			</div>
			</ConfigProvider>
		</div>
	);
}

function formatDate(value: Dayjs | null | undefined, fallback: string) {
	return value?.format("YYYY-MM-DD") ?? fallback;
}
