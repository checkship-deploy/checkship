'use client';

import { RocketLaunchIcon } from '@phosphor-icons/react/ssr';
import { useState, type KeyboardEvent } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SectionLoader } from '@/components/states/loaders';
import { cn } from '@/lib/cn';
import type { Day, Summary } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

const PARTS = {
	failed: 'border-[1.5px] border-danger',
	other: 'bg-control',
	succeeded: 'bg-brand'
} as const;

/** Every bar starts at zero. Failed ones are hollow, so color isn't the only difference. */
export function DailyChart({ summary, isError }: { summary?: Summary; isError: boolean }) {
	const { deployments: text } = useTexts();
	const [isTable, setIsTable] = useState(false);
	return (
		<DetailSection
			icon={RocketLaunchIcon}
			title={text.title}
			end={
				summary && (
					<Button size="compact" onClick={() => setIsTable(!isTable)}>
						{isTable ? text.asChart : text.asTable}
					</Button>
				)
			}
		>
			{summary ? (
				isTable ? (
					<DaysTable days={summary.series} />
				) : (
					<Bars days={summary.series} />
				)
			) : isError ? (
				<Notice>{text.notLoaded}</Notice>
			) : (
				<SectionLoader label={text.loading} />
			)}
		</DetailSection>
	);
}

/** The server counts in the days of this time zone, so a day has no time zone here. */
function useDayName() {
	const { locale } = useTexts();
	const format = new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'short',
		timeZone: 'UTC'
	});
	return ({ date }: Day) => format.format(new Date(date));
}

const totalOf = ({ succeeded, failed, other }: Day) => succeeded + failed + other;

function Bars({ days }: { days: Day[] }) {
	const { deployments: text } = useTexts();
	const dayName = useDayName();
	const [chosen, setChosen] = useState<number | null>(null);
	const top = Math.max(1, ...days.map(totalOf));
	const last = days.length - 1;
	const day = chosen === null ? undefined : days[chosen];
	const hasOther = days.some(({ other }) => other > 0);

	const move = (event: KeyboardEvent) => {
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		event.preventDefault();
		setChosen(Math.min(last, Math.max(0, (chosen ?? last + 1) + step)));
	};

	return (
		<>
			<div
				role="group"
				aria-label={text.byDayKeys}
				tabIndex={0}
				onKeyDown={move}
				className="relative rounded-md pt-5 focus-visible:outline-offset-6"
			>
				<span aria-hidden="true" className="absolute top-0 left-0 text-sm text-muted">
					{top}
				</span>
				<div
					aria-hidden="true"
					className="flex h-32 border-t border-b border-t-line border-b-control"
				>
					{days.map((each, index) => (
						<span
							key={each.date}
							onPointerEnter={() => setChosen(index)}
							className={cn(
								'flex flex-1 flex-col items-center justify-end gap-0.5',
								index === chosen && 'bg-subtle'
							)}
						>
							{(['failed', 'other', 'succeeded'] as const).map(
								(part) =>
									each[part] > 0 && (
										<i
											key={part}
											className={cn('w-[62%] max-w-3.5', PARTS[part])}
											style={{ height: `${(each[part] / top) * 100}%` }}
										/>
									)
							)}
						</span>
					))}
				</div>
				<div aria-hidden="true" className="relative mt-1.5 h-6 text-sm text-muted">
					{[0, 7, 14, 21, last].map((index, place) => {
						const day = days[index];
						return (
							day && (
								<span
									key={day.date}
									className={cn(
										'absolute whitespace-nowrap',
										place % 2 === 1 && '@max-[40rem]:hidden',
										index === last ? 'right-0' : index > 0 && '-translate-x-1/2'
									)}
									style={{
										left:
											index === last
												? undefined
												: `${index && ((index + 0.5) / days.length) * 100}%`
									}}
								>
									{dayName(day)}
								</span>
							)
						);
					})}
				</div>
			</div>
			<div className="mt-2 flex min-h-6 flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
				<p role="status">
					{day ? (
						<>
							<b className="font-semibold">{dayName(day)}</b>{' '}
							{[
								text.deployments(totalOf(day)),
								day.failed > 0 && text.failed(day.failed),
								day.other > 0 && text.other(day.other)
							]
								.filter(Boolean)
								.join(', ')}
						</>
					) : (
						text.hint
					)}
				</p>
				<Key
					items={[
						[PARTS.succeeded, text.worked],
						[PARTS.failed, text.failedOnes],
						...(hasOther ? [[PARTS.other, text.otherOnes] as [string, string]] : [])
					]}
				/>
			</div>
		</>
	);
}

/** What each color means. */
export const Key = ({ items }: { items: [className: string, label: string][] }) => (
	<p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted">
		{items.map(([className, label]) => (
			<span key={label} className="flex items-center gap-2">
				<i className={cn('size-2.5', className)} />
				{label}
			</span>
		))}
	</p>
);

function DaysTable({ days }: { days: Day[] }) {
	const { deployments: text } = useTexts();
	const dayName = useDayName();
	return (
		<div
			role="region"
			aria-label={text.byDay}
			tabIndex={0}
			className="max-h-60 overflow-y-auto [scrollbar-width:thin]"
		>
			<table className="w-full tabular-nums">
				<thead className="sticky top-0 bg-background">
					<tr className="h-9 text-left text-sm text-muted">
						{[text.day, text.worked, text.failedOnes, text.otherOnes].map((name) => (
							<th key={name} scope="col" className="font-normal">
								{name}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{days.toReversed().map((day) => (
						<tr key={day.date} className="h-9 border-t border-line">
							<td>{dayName(day)}</td>
							<td>{day.succeeded}</td>
							<td>{day.failed}</td>
							<td>{day.other}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
