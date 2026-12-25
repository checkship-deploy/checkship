'use client';

import { ChartBarIcon, RocketLaunchIcon } from '@phosphor-icons/react/ssr';
import { ChartSection } from '@/components/ui/chart-section';
import type { Chart } from '@/components/ui/days-chart';
import { formatDuration } from '@/lib/dates';
import type { Day, Summary } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

// Failed ones are hollow, so color isn't the only difference.
const FAILED = 'border-[1.5px] border-danger';

type DailyChartProps = {
	summary?: Summary;
	isError: boolean;
	/** It can show how long they took instead. */
	hasTime?: boolean;
};

export function DailyChart({ summary, isError, hasTime = false }: DailyChartProps) {
	const { deployments: text } = useTexts();
	const counted = useCounted();
	const timed = useTimed();
	return (
		<ChartSection
			icon={hasTime ? ChartBarIcon : RocketLaunchIcon}
			title={hasTime ? text.lastDays : text.title}
			switchLabel={text.whatToShow}
			views={
				summary && [
					{ name: text.count, chart: counted(summary.series) },
					...(hasTime ? [{ name: text.time, chart: timed(summary.series) }] : [])
				]
			}
			loading={text.loading}
			problem={isError ? text.notLoaded : undefined}
		/>
	);
}

export function useCounted() {
	const { deployments: text } = useTexts();
	return (days: Day[]): Chart => {
		const other = days.map(({ other }) => other);
		return {
			label: text.byDay,
			days: days.map(({ date }) => date),
			parts: [
				{ label: text.worked, className: 'bg-brand', values: days.map((day) => day.succeeded) },
				{ label: text.failedOnes, className: FAILED, values: days.map(({ failed }) => failed) },
				...(other.some(Boolean)
					? [{ label: text.otherOnes, className: 'bg-control', values: other }]
					: [])
			],
			describe: (index) => {
				const { succeeded, failed, other } = days[index];
				return [
					text.deployments(succeeded + failed + other),
					failed > 0 && text.failed(failed),
					other > 0 && text.other(other)
				]
					.filter(Boolean)
					.join(', ');
			}
		};
	};
}

export function useTimed() {
	const { deployments: text } = useTexts();
	return (days: Day[]): Chart => {
		const usual = days.map((day) => day.median_duration ?? 0);
		const slowest = days.map((day) => day.max_duration ?? 0);
		return {
			label: text.timeByDay,
			days: days.map(({ date }) => date),
			parts: [
				{ label: text.usual, className: 'bg-brand', values: usual },
				{
					label: text.slowest,
					className: 'bg-brand/40',
					values: slowest.map((value, index) => value - usual[index]),
					shown: slowest
				}
			],
			format: (value) => formatDuration(value),
			describe: (index) =>
				days[index].max_duration
					? text.took(formatDuration(usual[index]), formatDuration(slowest[index]))
					: text.noneThatDay
		};
	};
}
