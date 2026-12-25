'use client';

import {
	RocketLaunchIcon,
	ShippingContainerIcon,
	TerminalWindowIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { deploymentPath } from '@/components/apps/current-app';
import { OutcomeIcon } from '@/components/apps/outcome';
import { SourceName } from '@/components/apps/source';
import { tookOf } from '@/components/deployments/last-bars';
import { Button } from '@/components/ui/button';
import { TwoLines } from '@/components/ui/data-table';
import { RowMenu } from '@/components/ui/menu';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/dates';
import { failureOf } from '@/lib/deployment-logs';
import { deploymentOutcome, type App, type Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { groupByDay } from '@/lib/timeline';
import { useNow } from '@/lib/use-now';

type DaySectionsProps<Item> = {
	/** Newest first. */
	items: Item[];
	at: (item: Item) => string;
	/** A day to go to. */
	day?: string | null;
	children: (item: Item) => ReactNode;
};

/** Things by day. Each row draws its part of the line between the icons. */
export function DaySections<Item>({ items, at, day, children }: DaySectionsProps<Item>) {
	const { locale } = useTexts();
	const asked = useRef<HTMLHeadingElement>(null);
	const groups = groupByDay(items, at, locale);
	const isThere = groups.some(({ key }) => key === day);

	useEffect(() => {
		if (!isThere) return;
		asked.current?.focus({ preventScroll: true });
		asked.current?.scrollIntoView({ block: 'start' });
	}, [isThere, day]);

	return (
		<div className="grid gap-4 @min-[66rem]:gap-0">
			{groups.map(({ key, label, items }) => (
				<section
					key={key}
					aria-label={label}
					className="border-line @min-[66rem]:grid @min-[66rem]:grid-cols-[8.5rem_minmax(0,1fr)] @min-[66rem]:gap-x-6 @min-[66rem]:py-4 @min-[66rem]:not-first:border-t @min-[66rem]:first:pt-0"
				>
					<h3
						ref={key === day ? asked : undefined}
						tabIndex={-1}
						className="flex scroll-mt-4 justify-between pb-1.5 text-sm font-medium outline-none @min-[66rem]:flex-col @min-[66rem]:justify-start @min-[66rem]:gap-0.5 @min-[66rem]:pt-4.5"
					>
						{/* The number of the day stays with its month. */}
						{label.replace(/ (?=\S+$)/, '\u00a0')}
						<span className="font-normal text-muted tabular-nums">{items.length}</span>
					</h3>
					<ol>{items.map(children)}</ol>
				</section>
			))}
		</div>
	);
}

/** From the middle of the icon above to the middle of this one. */
export const JOINED = cn(
	'bg-background',
	'not-first:before:absolute not-first:before:left-4 not-first:before:border-l not-first:before:border-line',
	'@max-[40rem]:not-first:before:bottom-[calc(100%-0.625rem)] @max-[40rem]:not-first:before:h-[calc(100%-2rem)]',
	'@min-[40rem]:not-first:before:bottom-1/2 @min-[40rem]:not-first:before:h-full'
);

/** The icon covers the line behind it, in the color of its row. */
export const JOINED_ICON = 'relative z-1 grid size-8 place-items-center bg-inherit [&>svg]:size-5';

type FeedProps = {
	deployments: Deployment[];
	apps: App[];
	/** A day to go to. */
	day?: string | null;
	/** Said instead of the state. */
	state?: (deployment: Deployment) => ReactNode;
};

/** Deployments by day. One line runs through the middle of every icon. */
export function Feed({ deployments, apps, day, state }: FeedProps) {
	// What comes in while someone looks is marked for a moment.
	const [newestAtFirst] = useState(() =>
		deployments[0] ? Date.parse(deployments[0].requested_at) : 0
	);
	return (
		<DaySections items={deployments} at={({ requested_at }) => requested_at} day={day}>
			{(deployment) => (
				<FeedRow
					key={`${deployment.app_id}:${deployment.deployment_number}`}
					deployment={deployment}
					name={apps.find(({ id }) => id === deployment.app_id)?.name}
					isNew={Date.parse(deployment.requested_at) > newestAtFirst}
					state={state?.(deployment)}
				/>
			)}
		</DaySections>
	);
}

type FeedRowProps = {
	deployment: Deployment;
	/** Unknown once the application was deleted. */
	name?: string;
	isNew: boolean;
	state?: ReactNode;
};

function FeedRow({ deployment, name, isNew, state: shownState }: FeedRowProps) {
	const { overview, apps, common, locale, deployments } = useTexts();
	const text = overview.activity;
	const { app_id, deployment_number: number, environment, state, source } = deployment;
	const outcome = deploymentOutcome(state);
	const took = tookOf(deployment);
	const page = `/apps/${app_id}/`;
	const title = `${name ?? app_id} #${number}`;
	return (
		<li
			className={cn(
				'relative grid grid-cols-[2rem_minmax(0,1fr)_auto_2.75rem] items-start gap-x-3 gap-y-0.5 rounded-md py-2.5',
				'@min-[40rem]:min-h-14 @min-[40rem]:grid-cols-[2rem_minmax(0,1fr)_6rem_10rem_4.75rem_2.75rem] @min-[40rem]:items-center @min-[40rem]:gap-x-4 @min-[40rem]:py-1',
				shownState
					? '@min-[58rem]:grid-cols-[2rem_minmax(0,1fr)_7rem_12rem_5rem_4.75rem_2.75rem]'
					: '@min-[58rem]:grid-cols-[2rem_minmax(0,1fr)_7rem_7rem_5rem_4.75rem_2.75rem]',
				JOINED,
				isNew && 'just-came'
			)}
		>
			<span className={JOINED_ICON}>
				<OutcomeIcon outcome={outcome} />
			</span>
			<TwoLines
				canWrap={outcome === 'failed'}
				note={
					outcome === 'failed' ? (
						apps.deployment.failures[failureOf(state.error_code)][0]
					) : (
						<SourceName source={source} />
					)
				}
			>
				<Link
					href={deploymentPath(deployment)}
					className="font-medium underline-offset-4 hover:underline"
				>
					{name ?? app_id} <span className="font-normal text-muted">#{number}</span>
				</Link>
			</TwoLines>
			<span className="@max-[40rem]:col-span-3 @max-[40rem]:col-start-2 @max-[40rem]:row-start-2 @max-[40rem]:justify-self-end @max-[40rem]:text-sm @max-[40rem]:text-muted">
				{common.environments[environment]}
			</span>
			<span className="min-w-0 @max-[40rem]:col-span-3 @max-[40rem]:col-start-2 @max-[40rem]:row-start-2 @max-[40rem]:pr-20 @max-[40rem]:text-sm">
				{shownState ?? apps.states[outcome]}
			</span>
			<span className="text-right text-muted tabular-nums @max-[58rem]:hidden">
				{outcome === 'running' ? (
					<Running since={state.started_at ?? deployment.requested_at} />
				) : (
					took > 0 && formatDuration(took)
				)}
			</span>
			<time
				dateTime={deployment.requested_at}
				className="text-right whitespace-nowrap text-muted tabular-nums @max-[40rem]:col-start-3 @max-[40rem]:row-start-1"
			>
				{new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(
					new Date(deployment.requested_at)
				)}
			</time>
			<span className="justify-self-end @max-[40rem]:col-start-4 @max-[40rem]:row-start-1 @max-[40rem]:-mt-1.5">
				<RowMenu
					of={title}
					groups={[
						[
							{
								icon: RocketLaunchIcon,
								label: text.openDeployment,
								href: deploymentPath(deployment)
							},
							{ icon: ShippingContainerIcon, label: text.openApp, href: page },
							{
								icon: TerminalWindowIcon,
								label: deployments.logs,
								href: `${page}logs/?environment=${environment}`
							}
						]
					]}
				/>
			</span>
		</li>
	);
}

/** How long something runs already. */
export const Running = ({ since }: { since: string }) =>
	formatDuration((useNow(true) - Date.parse(since)) / 1000);

type OlderProps = { count: number; hasMore: boolean; isLoading: boolean; onMore: () => void };

/** Under the list: more of it, or that there is no more. */
export function Older({ count, hasMore, isLoading, onMore }: OlderProps) {
	const text = useTexts().overview.activity;
	return (
		<div className="mt-3 flex min-h-9 flex-wrap items-center justify-between gap-3">
			<p className="text-sm text-muted tabular-nums">{hasMore ? text.shown(count) : text.all}</p>
			{hasMore && (
				<Button
					size="compact"
					isLoading={isLoading}
					loadingLabel={text.loadingOlder}
					onClick={onMore}
				>
					{text.older}
				</Button>
			)}
		</div>
	);
}
