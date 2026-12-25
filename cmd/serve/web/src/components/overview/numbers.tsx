'use client';

import { ArrowDownRightIcon, ArrowUpRightIcon, EqualsIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { Numbers } from '@/components/layout/detail';
import { usePercent } from '@/components/targets/facts';
import { formatDuration } from '@/lib/dates';
import type { OverviewSummary } from '@/lib/overview-queries';
import { useTexts } from '@/lib/texts';
import { Changing } from './parts';

/** How something compares with the period before. The arrow only repeats the words. */
type Words = { up: (value: string) => string; down: Words['up'] };

export function useCompare() {
	const text = useTexts().overview.numbers;
	return function compare(
		now: number | null,
		before: number | null,
		say: (difference: number) => string,
		{ up, down }: Words
	): ReactNode {
		if (now === null || before === null) return text.noBefore;
		const difference = Math.round(now - before);
		const [Icon, words] =
			difference === 0
				? [EqualsIcon, text.same]
				: difference > 0
					? [ArrowUpRightIcon, up(say(difference))]
					: [ArrowDownRightIcon, down(say(-difference))];
		return (
			<span className="flex gap-1.5">
				<Icon size={14} aria-hidden="true" className="mt-[3px] shrink-0" />
				<span>{words}</span>
			</span>
		);
	};
}

export const inPercent = (rate: number | null) => (rate === null ? null : Math.round(rate * 100));

/** The four numbers of the period. */
export function PeriodNumbers({ summary }: { summary: OverviewSummary }) {
	const text = useTexts().overview.numbers;
	const percent = usePercent();
	const compare = useCompare();
	const { current, previous, days, environment } = summary;

	const time = { up: text.slower, down: text.faster };
	const recovery = current.median_recovery;
	return (
		// Another period has other numbers: they did not change.
		<Numbers
			key={`${days}${environment}`}
			cells={[
				{
					value: <Changing>{current.deployments}</Changing>,
					label: text.deployments(current.deployments),
					note: compare(current.deployments, previous.deployments || null, String, {
						up: text.more,
						down: text.fewer
					})
				},
				{
					value: (
						<Changing>
							{current.success_rate === null ? text.none : percent(current.success_rate)}
						</Changing>
					),
					label: text.worked,
					note: compare(
						inPercent(current.success_rate),
						inPercent(previous.success_rate),
						text.points,
						{ up: text.higher, down: text.lower }
					)
				},
				{
					value: (
						<Changing>
							{current.median_duration === null
								? text.none
								: formatDuration(current.median_duration)}
						</Changing>
					),
					label: text.usual,
					note: compare(current.median_duration, previous.median_duration, formatDuration, time)
				},
				recovery === null
					? {
							value: text.none,
							label: text.noRecovery,
							note: environment === 'staging' ? text.inStaging : text.inProduction
						}
					: {
							value: <Changing>{formatDuration(recovery, true)}</Changing>,
							label: text.recovery,
							note: compare(
								recovery,
								previous.median_recovery,
								(seconds) => formatDuration(seconds, true),
								time
							)
						}
			]}
		/>
	);
}
