'use client';

import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';

export type Part = {
	label: string;
	className: string;
	/** How high it is, for each day. */
	values: number[];
	/** What the table says, where that isn't its height. */
	shown?: number[];
	/** In the table, where the parts are not all the same kind of number. */
	format?: (value: number) => string;
};

export type Chart = {
	label: string;
	/** YYYY-MM-DD, oldest first. */
	days: string[];
	/** From the bottom of a bar to its top. */
	parts: Part[];
	format?: (value: number) => string;
	/** What is said about a day. */
	describe: (index: number) => string;
};

/** The days are those of the reader, so a day has no time zone here. */
export function useDayName(
	options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
) {
	const { locale } = useTexts();
	const format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
	return (day: string) => format.format(new Date(day));
}

/** A day is chosen by pointing at it, by touching it, or with the arrow keys. */
export function useChosenDay(count: number, onEnter?: (index: number) => void) {
	const [chosen, setChosen] = useState<number | null>(null);
	const move = (event: KeyboardEvent) => {
		if (event.key === 'Enter' && chosen !== null) onEnter?.(chosen);
		const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
		if (!step) return;
		event.preventDefault();
		setChosen(Math.min(count - 1, Math.max(0, (chosen ?? count) + step)));
	};
	return { chosen, setChosen, move };
}

type DayBarsProps = Pick<Chart, 'days' | 'parts' | 'format'> & {
	chosen: number | null;
	onChoose: (index: number) => void;
	/** Opens a day: a click with a mouse. Touching a day only reads it. */
	onOpen?: (index: number) => void;
	canOpen?: (index: number) => boolean;
	className?: string;
	/** How wide a bar is in its day. */
	barWidth?: string;
};

/** One bar a day, below the highest value. Every bar starts at zero. */
export function DayBars({
	days,
	parts,
	format = String,
	chosen,
	onChoose,
	onOpen,
	canOpen = () => false,
	className = 'h-32',
	barWidth = 'w-[62%] max-w-3.5'
}: DayBarsProps) {
	const top = Math.max(
		1,
		...days.map((_, index) => parts.reduce((sum, { values }) => sum + values[index], 0))
	);
	return (
		<div aria-hidden="true" className="relative pt-5">
			<span className="absolute top-0 left-0 text-sm text-muted">{format(top)}</span>
			<div className={cn('flex border-t border-b border-t-line border-b-control', className)}>
				{days.map((day, index) => (
					<span
						key={day}
						onPointerEnter={() => onChoose(index)}
						onPointerUp={({ pointerType, button }) => {
							if (pointerType === 'mouse' && button === 0 && canOpen(index)) onOpen?.(index);
						}}
						className={cn(
							'flex flex-1 flex-col items-center justify-end gap-0.5',
							index === chosen && 'bg-subtle',
							canOpen(index) && 'cursor-pointer'
						)}
					>
						{parts
							.toReversed()
							.map(
								({ label, className, values }) =>
									values[index] > 0 && (
										<i
											key={label}
											className={cn(barWidth, className)}
											style={{ height: `${(values[index] / top) * 100}%` }}
										/>
									)
							)}
					</span>
				))}
			</div>
		</div>
	);
}

/** The names under the bars: each day of a week, and only some of more days. */
export function DayAxis({ days }: { days: string[] }) {
	const dayName = useDayName();
	const weekday = useDayName({ weekday: 'short' });
	const last = days.length - 1;
	const isWeek = days.length <= 7;
	const step = Math.max(1, Math.floor(last / 4));
	const marks = isWeek ? days.map((_, index) => index) : [0, step, 2 * step, 3 * step, last];
	return (
		<div aria-hidden="true" className="relative mt-1.5 h-6 text-sm text-muted">
			{marks.map((index, place) => {
				const day = days[index];
				const isBetween = isWeek || (index > 0 && index < last);
				return (
					day && (
						<span
							key={day}
							className={cn(
								'absolute whitespace-nowrap',
								place % 2 === 1 && !isWeek && '@max-[40rem]:hidden',
								isBetween ? '-translate-x-1/2' : index === last && 'right-0'
							)}
							style={{ left: isBetween ? `${((index + 0.5) / days.length) * 100}%` : undefined }}
						>
							{isWeek ? weekday(day) : dayName(day)}
						</span>
					)
				);
			})}
		</div>
	);
}

export function DaysChart({ label, days, parts, format, describe }: Chart) {
	const { charts: text } = useTexts();
	const dayName = useDayName();
	const { chosen, setChosen, move } = useChosenDay(days.length);
	const day = chosen === null ? undefined : days[chosen];
	return (
		<>
			<div
				role="group"
				aria-label={text.withKeys(label)}
				tabIndex={0}
				onKeyDown={move}
				className="rounded-md focus-visible:outline-offset-6"
			>
				<DayBars {...{ days, parts, format, chosen }} onChoose={setChosen} />
				<DayAxis days={days} />
			</div>
			<div className="mt-2 flex min-h-6 flex-wrap items-center justify-between gap-x-6 gap-y-2 text-sm">
				<p role="status">
					{day && chosen !== null ? (
						<>
							<b className="font-semibold">{dayName(day)}</b> {describe(chosen)}
						</>
					) : (
						text.hint
					)}
				</p>
				<Key items={parts.map(({ className, label }) => [className, label])} />
			</div>
		</>
	);
}

type KeyProps = { items: [className: string, label: string][]; className?: string };

/** What each color means. */
export const Key = ({ items, className }: KeyProps) => (
	<p className={cn('flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted', className)}>
		{items.map(([className, label]) => (
			<span key={label} className="flex items-center gap-2">
				<i className={cn('size-2.5', className)} />
				{label}
			</span>
		))}
	</p>
);

/** The same numbers to read. */
export function DaysTable({ label, days, parts, format = String }: Omit<Chart, 'describe'>) {
	const { charts: text } = useTexts();
	const dayName = useDayName();
	return (
		<div
			role="region"
			aria-label={label}
			tabIndex={0}
			className="max-h-60 overflow-y-auto [scrollbar-width:thin]"
		>
			<table className="w-full tabular-nums">
				<thead className="sticky top-0 bg-background">
					<tr className="h-9 text-left text-sm text-muted">
						{[text.day, ...parts.map(({ label }) => label)].map((name) => (
							<th key={name} scope="col" className="font-normal">
								{name}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{days
						.map((day, index) => (
							<tr key={day} className="h-9 border-t border-line">
								<td>{dayName(day)}</td>
								{parts.map(({ label, values, shown = values, format: own = format }) => (
									<td key={label}>{own(shown[index])}</td>
								))}
							</tr>
						))
						.toReversed()}
				</tbody>
			</table>
		</div>
	);
}
