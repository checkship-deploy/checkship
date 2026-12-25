'use client';

import { ChartBarIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCounted, useTimed } from '@/components/deployments/daily-chart';
import { Button } from '@/components/ui/button';
import {
	DayAxis,
	DayBars,
	DaysTable,
	Key,
	useChosenDay,
	useDayName
} from '@/components/ui/days-chart';
import { cn } from '@/lib/cn';
import type { OverviewSummary } from '@/lib/overview-queries';
import { useTexts } from '@/lib/texts';
import { toSearch } from './filters';
import { Block, Strip } from './parts';

/** The page with the failures, with the same filters. */
export const failuresPath = (
	{ days, environment }: Pick<OverviewSummary, 'days' | 'environment'>,
	day?: string
) => `/failures/${toSearch({ range: days, environment }, day ? { day } : {})}`;

/** How many deployments, and how long they took, above the same days. */
export function DayByDay({ summary }: { summary: OverviewSummary }) {
	const { overview, charts } = useTexts();
	const text = overview.charts;
	const [isTable, setIsTable] = useState(false);
	const counted = useCounted()(summary.series);
	const timed = useTimed()(summary.series);
	return (
		<Strip>
			<Block
				icon={ChartBarIcon}
				title={text.title}
				end={
					<Button size="compact" onClick={() => setIsTable(!isTable)}>
						{isTable ? charts.asChart : charts.asTable}
					</Button>
				}
			>
				{isTable ? (
					<DaysTable
						label={text.title}
						days={counted.days}
						parts={[
							...counted.parts,
							...timed.parts.map((part, index) => ({
								...part,
								label: text.columns[index],
								format: timed.format
							}))
						]}
					/>
				) : (
					<Chart key={summary.days} {...{ summary, counted, timed }} />
				)}
			</Block>
		</Strip>
	);
}

type ChartProps = {
	summary: OverviewSummary;
	counted: ReturnType<ReturnType<typeof useCounted>>;
	timed: ReturnType<ReturnType<typeof useTimed>>;
};

function Chart({ summary, counted, timed }: ChartProps) {
	const { overview, charts } = useTexts();
	const text = overview.charts;
	const router = useRouter();
	const dayName = useDayName({ weekday: 'short', day: 'numeric', month: 'short' });
	const { days } = counted;
	const canOpen = (index: number) => summary.series[index]?.failed > 0;
	const pathOf = (index: number) => failuresPath(summary, days[index]);
	const open = (index: number) => {
		if (canOpen(index)) router.push(pathOf(index));
	};
	const { chosen, setChosen, move } = useChosenDay(days.length, open);
	const day = chosen === null ? undefined : summary.series[chosen];

	const barWidth =
		days.length <= 7
			? 'w-[62%] max-w-10'
			: days.length > 31
				? 'w-[80%] max-w-3.5'
				: 'w-[62%] max-w-5';
	const row = 'grid gap-x-6 gap-y-1 @min-[48rem]:grid-cols-[8.5rem_minmax(0,1fr)]';
	return (
		<>
			<div
				role="group"
				aria-label={charts.withKeys(text.title)}
				tabIndex={0}
				onKeyDown={move}
				className="grid gap-5 rounded-md focus-visible:outline-offset-6"
			>
				{[
					{ name: text.count, chart: counted, height: 'h-28' },
					{ name: text.time, chart: timed, height: 'h-20' }
				].map(({ name, chart, height }) => (
					<div key={name} className={row}>
						<div className="flex flex-wrap justify-between gap-x-4 gap-y-1.5 @min-[48rem]:flex-col @min-[48rem]:justify-start @min-[48rem]:pt-5">
							<p className="font-medium">{name}</p>
							<Key
								items={chart.parts.map(({ className, label }) => [className, label])}
								className="@min-[48rem]:flex-col @min-[48rem]:items-start"
							/>
						</div>
						<DayBars
							{...{ days, chosen, canOpen }}
							parts={chart.parts}
							format={chart.format}
							onChoose={setChosen}
							onOpen={open}
							className={height}
							barWidth={barWidth}
						/>
					</div>
				))}
				<div className={cn(row, '-mt-5')}>
					<div className="@min-[48rem]:col-start-2">
						<DayAxis days={days} />
					</div>
				</div>
			</div>
			<div className="mt-3 flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 text-sm @min-[48rem]:pl-40">
				<p role="status">
					{day && chosen !== null ? (
						<>
							<b className="font-semibold">{dayName(day.date)}</b>{' '}
							{[counted.describe(chosen), day.max_duration && timed.describe(chosen)]
								.filter(Boolean)
								.join(', ')}
						</>
					) : (
						<span className="text-muted">
							<span className="pointer-coarse:hidden">
								{text.point} {summary.current.failed > 0 && text.click}
							</span>
							<span className="hidden pointer-coarse:inline">{text.tap}</span>
						</span>
					)}
				</p>
				{day && chosen !== null && day.failed > 0 && (
					<Link
						href={pathOf(chosen)}
						className="inline-flex items-center underline underline-offset-4 pointer-coarse:min-h-11"
					>
						{text.seeFailures(day.failed)}
					</Link>
				)}
			</div>
		</>
	);
}
