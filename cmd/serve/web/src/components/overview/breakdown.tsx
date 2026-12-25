'use client';

import { CirclesThreeIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { usePercent } from '@/components/targets/facts';
import { ButtonLink } from '@/components/ui/button-link';
import { cn } from '@/lib/cn';
import { failureOf } from '@/lib/deployment-logs';
import type { OverviewSummary } from '@/lib/overview-queries';
import { useTexts } from '@/lib/texts';
import { failuresPath } from './day-by-day';
import { Block, Calm, Changing, Pair } from './parts';

type BreakdownProps = { summary: OverviewSummary };

/** Why they failed, and where they went. */
export const Breakdown = ({ summary }: BreakdownProps) => (
	<Pair>
		<Why summary={summary} />
		<Places summary={summary} />
	</Pair>
);

type Share = {
	key: string;
	name: ReactNode;
	note: ReactNode;
	count: number;
	/** The failed ones are hollow. */
	parts: { count: number; className: string }[];
};

type SharesProps = {
	rows: Share[];
	all: number;
	isLarge?: boolean;
	/** Where they are not just counted. */
	format?: (count: number) => string;
};

/** Each bar is a part of the whole, so a full one is all of them. */
export const Shares = ({ rows, all, isLarge = false, format }: SharesProps) => {
	const text = useTexts().overview;
	return (
		<ul className={cn('grid', isLarge ? 'gap-7' : 'gap-4.5')}>
			{rows.map(({ key, name, note, count, parts }) => (
				<li
					key={key}
					className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5"
				>
					<span>{name}</span>
					<span className="text-sm text-muted tabular-nums">
						<b className="text-base font-semibold text-foreground">
							<Changing>{format ? format(count) : count}</Changing>
						</b>{' '}
						{text.ofAll(format ? format(all) : all)}
					</span>
					<span
						aria-hidden="true"
						className={cn('col-span-2 flex gap-0.5 bg-subtle', isLarge ? 'h-3.5' : 'h-2')}
					>
						{parts.map(
							({ count, className }) =>
								count > 0 && (
									<i
										key={className}
										className={cn('min-w-1', className)}
										style={{ width: `${(count / all) * 100}%` }}
									/>
								)
						)}
					</span>
					<span className="col-span-2 text-sm text-muted">{note}</span>
				</li>
			))}
		</ul>
	);
};

export const HOLLOW = 'border-[1.5px] border-danger bg-background';
/** As many as the block beside it has room for. */
const MOST = 3;

function Why({ summary }: BreakdownProps) {
	const { overview, apps } = useTexts();
	const text = overview.why;
	const { failed } = summary.current;
	const shown = summary.errors.slice(0, summary.errors.length > MOST ? MOST - 1 : MOST);
	const others = failed - shown.reduce((sum, { count }) => sum + count, 0);
	const rows = shown.map(({ code, count }) => ({
		key: code,
		name: apps.deployment.failures[failureOf(code)][0],
		note: (<code className="font-mono text-xs [overflow-wrap:anywhere]">{code}</code>) as ReactNode,
		count,
		parts: [{ count, className: HOLLOW }]
	}));
	if (others > 0) {
		rows.push({
			key: 'others',
			name: text.others,
			note: text.othersNote,
			count: others,
			parts: [{ count: others, className: HOLLOW }]
		});
	}
	return (
		<Block
			icon={XCircleIcon}
			title={text.title}
			end={
				failed > 0 && (
					<ButtonLink size="compact" href={failuresPath(summary)}>
						<span>
							{text.see(failed)}
							<span className="sr-only">{text.failures}</span>
						</span>
					</ButtonLink>
				)
			}
		>
			{failed > 0 ? (
				<Shares key={`${summary.days}${summary.environment}`} rows={rows} all={failed} />
			) : (
				<Calm isGood title={text.none} note={text.noneNote(summary.days)} />
			)}
		</Block>
	);
}

function Places({ summary }: BreakdownProps) {
	const { overview, common } = useTexts();
	const text = overview.environments;
	const percent = usePercent();
	return (
		<Block icon={CirclesThreeIcon} title={text.title}>
			<Shares
				key={`${summary.days}${summary.environment}`}
				isLarge
				all={summary.current.deployments}
				rows={summary.by_environment
					.filter(({ deployments }) => deployments > 0)
					.map(({ environment, deployments, succeeded, failed }) => {
						const ended = succeeded + failed;
						return {
							key: environment,
							name: common.environments[environment],
							note: ended > 0 ? text.worked(percent(succeeded / ended), failed) : text.noneEnded,
							count: deployments,
							parts: [
								{ count: succeeded, className: 'bg-brand' },
								{ count: failed, className: HOLLOW },
								{ count: deployments - ended, className: 'bg-control' }
							]
						};
					})}
			/>
		</Block>
	);
}
