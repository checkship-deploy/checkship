'use client';

import { useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';

type Part = {
	label: string;
	className: string;
	/** How high it is, for each day. */
	values: number[];
	/** What the table says, where that isn't its height. */
	shown?: number[];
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
function useDayName() {
	const { locale } = useTexts();
	const format = new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'short',
		timeZone: 'UTC'
	});
	return (day: string) => format.format(new Date(day));
}

/** One bar a day. Every bar starts at zero. */
export function DaysChart({ label, days, parts, format = String, describe }: Chart) {
	const { charts: text } = useTexts();
	const dayName = useDayName();
	const [chosen, setChosen] = useState<number | null>(null);
	const top = Math.max(
		1,
		...days.map((_, index) => parts.reduce((sum, { values }) => sum + values[index], 0))
	);
	const last = days.length - 1;
	const day = chosen === null ? undefined : days[chosen];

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
				aria-label={text.withKeys(label)}
				tabIndex={0}
				onKeyDown={move}
				className="relative rounded-md pt-5 focus-visible:outline-offset-6"
			>
				<span aria-hidden="true" className="absolute top-0 left-0 text-sm text-muted">
					{format(top)}
				</span>
				<div
					aria-hidden="true"
					className="flex h-32 border-t border-b border-t-line border-b-control"
				>
					{days.map((day, index) => (
						<span
							key={day}
							onPointerEnter={() => setChosen(index)}
							className={cn(
								'flex flex-1 flex-col items-center justify-end gap-0.5',
								index === chosen && 'bg-subtle'
							)}
						>
							{parts
								.toReversed()
								.map(
									({ label, className, values }) =>
										values[index] > 0 && (
											<i
												key={label}
												className={cn('w-[62%] max-w-3.5', className)}
												style={{ height: `${(values[index] / top) * 100}%` }}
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
									key={day}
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

/** The same numbers to read. */
export function DaysTable({ label, days, parts, format = String }: Chart) {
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
								{parts.map(({ label, values, shown = values }) => (
									<td key={label}>{format(shown[index])}</td>
								))}
							</tr>
						))
						.toReversed()}
				</tbody>
			</table>
		</div>
	);
}
