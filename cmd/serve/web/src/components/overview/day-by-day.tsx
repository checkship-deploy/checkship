'use client';

import { ChartBarIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useCounted, useTimed } from '@/components/deployments/daily-chart';
import { Button } from '@/components/ui/button';
import {
	DayAxis,
	DayBars,
	DaysTable,
	Key,
	useChosenDay,
	useDayName,
	type Chart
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
	const text = useTexts().overview.charts;
	const router = useRouter();
	const counted = useCounted()(summary.series);
	const timed = useTimed()(summary.series);
	const pathOf = (index: number) => failuresPath(summary, counted.days[index]);
	return (
		<DayRows
			title={text.title}
			rows={[
				{ name: text.count, chart: counted },
				{ name: text.time, chart: timed, columns: text.columns }
			]}
			describe={(index) =>
				[counted.describe(index), summary.series[index].max_duration && timed.describe(index)]
					.filter(Boolean)
					.join(', ')
			}
			hint={summary.current.failed > 0 ? text.click : undefined}
			canOpen={(index) => summary.series[index]?.failed > 0}
			onOpen={(index) => router.push(pathOf(index))}
			more={(index) =>
				summary.series[index].failed > 0 && (
					<Link
						href={pathOf(index)}
						className="inline-flex items-center underline underline-offset-4 pointer-coarse:min-h-11"
					>
						{text.seeFailures(summary.series[index].failed)}
					</Link>
				)
			}
		/>
	);
}

type DayRowsProps = {
	title: string;
	/** The first one is higher. Its days are those of all. */
	rows: { name: string; chart: Chart; /** Other names in the table. */ columns?: string[] }[];
	describe: (index: number) => string;
	/** What a click does. */
	hint?: string;
	canOpen?: (index: number) => boolean;
	onOpen?: (index: number) => void;
	/** After the words about a day. */
	more?: (index: number) => ReactNode;
};

/** Charts above the same days. One day is chosen in all of them. */
export function DayRows({ title, rows, ...reading }: DayRowsProps) {
	const { charts } = useTexts();
	const [isTable, setIsTable] = useState(false);
	const { days } = rows[0].chart;
	return (
		<Strip>
			<Block
				icon={ChartBarIcon}
				title={title}
				end={
					<Button size="compact" onClick={() => setIsTable(!isTable)}>
						{isTable ? charts.asChart : charts.asTable}
					</Button>
				}
			>
				{isTable ? (
					<DaysTable
						label={title}
						days={days}
						parts={rows.flatMap(({ chart, columns }) =>
							chart.parts.map((part, index) => ({
								...part,
								label: columns?.[index] ?? part.label,
								format: chart.format
							}))
						)}
					/>
				) : (
					<Rows key={days.length} {...{ title, rows }} {...reading} />
				)}
			</Block>
		</Strip>
	);
}

function Rows({ title, rows, describe, hint, canOpen, onOpen, more }: DayRowsProps) {
	const { overview, charts } = useTexts();
	const text = overview.charts;
	const dayName = useDayName({ weekday: 'short', day: 'numeric', month: 'short' });
	const { days } = rows[0].chart;
	const open = (index: number) => {
		if (canOpen?.(index)) onOpen?.(index);
	};
	const { chosen, setChosen, move } = useChosenDay(days.length, open);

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
				aria-label={charts.withKeys(title)}
				tabIndex={0}
				onKeyDown={move}
				className="grid gap-5 rounded-md focus-visible:outline-offset-6"
			>
				{rows.map(({ name, chart }, index) => (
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
							className={index === 0 ? 'h-28' : 'h-20'}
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
					{chosen !== null ? (
						<>
							<b className="font-semibold">{dayName(days[chosen])}</b> {describe(chosen)}
						</>
					) : (
						<span className="text-muted">
							<span className="pointer-coarse:hidden">
								{text.point} {hint}
							</span>
							<span className="hidden pointer-coarse:inline">{text.tap}</span>
						</span>
					)}
				</p>
				{chosen !== null && more?.(chosen)}
			</div>
		</>
	);
}
