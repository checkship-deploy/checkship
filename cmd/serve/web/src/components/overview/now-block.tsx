'use client';

import {
	RocketLaunchIcon,
	CaretRightIcon,
	CheckCircleIcon,
	HardDrivesIcon,
	ClockIcon,
	ListChecksIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { deploymentPath } from '@/components/apps/current-app';
import { OutcomeIcon } from '@/components/apps/outcome';
import { SourceName } from '@/components/apps/source';
import { tookOf } from '@/components/deployments/last-bars';
import { TwoLines } from '@/components/ui/data-table';
import { RowIcon } from '@/components/ui/row-icon';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/dates';
import { failureOf } from '@/lib/deployment-logs';
import { knownOf, liveOf, movedLast, usualTime } from '@/lib/overview';
import { useLastOf, useLogEnd, useQueueNumbers } from '@/lib/overview-queries';
import { deploymentOutcome, type App, type Deployment, type Target } from '@/lib/queries';
import { targetState } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useNow } from '@/lib/use-now';
import { Block, Busy, Ghosts, Strip, useAge } from './parts';

type NowBlockProps = { apps?: App[]; targets?: Target[] };

/** What happens now: one deployment in large, and beside it what comes next and where. */
export function NowBlock({ apps, targets }: NowBlockProps) {
	const text = useTexts().overview.now;
	// While one waits, the one that runs is only in the list of its application.
	const moved = movedLast(apps ?? []);
	const last = useLastOf(moved.map(({ id }) => id));
	const lastOf = (id: string) => last[moved.findIndex((app) => app.id === id)];
	const { running, waiting, ended } = liveOf(
		(apps ?? []).flatMap((app) => knownOf(app, lastOf(app.id)))
	);
	const shown = running[0] ?? ended ?? waiting[0];
	const nameOf = (one: Deployment) => apps?.find(({ id }) => id === one.app_id)?.name ?? one.app_id;

	return (
		<Strip
			className={cn(
				'grid grid-cols-[minmax(0,1fr)] [&>section+section]:border-line @max-[48rem]:[&>section+section]:border-t',
				'@min-[48rem]:grid-cols-2 @min-[48rem]:[&>section:first-child]:pr-8 @min-[48rem]:[&>section+section]:border-l @min-[48rem]:[&>section+section]:pl-8',
				'@min-[66rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
			)}
		>
			<Block
				icon={RocketLaunchIcon}
				title={text.title}
				end={
					shown && (
						<p role="status" className="text-sm text-muted">
							{running.length > 1
								? text.andMore(running.length - 1)
								: running.length > 0
									? text.deploying
									: waiting.length > 0
										? text.starts
										: text.quiet}
						</p>
					)
				}
			>
				{shown ? (
					<Stage
						// The next one starts with a bar of its own.
						key={`${shown.app_id}:${shown.deployment_number}`}
						deployment={shown}
						name={nameOf(shown)}
						last={lastOf(shown.app_id) ?? []}
					/>
				) : (
					<Ghosts count={4} />
				)}
			</Block>
			<Block icon={HardDrivesIcon} title={text.around} className="flex flex-col">
				<Around {...{ waiting, targets, nameOf }} isLoaded={apps !== undefined} />
			</Block>
		</Strip>
	);
}

/** So many lines of the log, that the block is as high as the one beside it. */
const LINES = 5;

type StageProps = { deployment: Deployment; name: string; last: Deployment[] };

function Stage({ deployment, name, last }: StageProps) {
	const { overview, apps, common } = useTexts();
	const text = overview.now;
	const age = useAge();
	const now = useNow(true);
	const { state, environment, source, requested_at, deployment_number: number } = deployment;
	const outcome = deploymentOutcome(state);
	const isRunning = outcome === 'running';
	const { data: log = [] } = useLogEnd(deployment, LINES);

	const usual = usualTime(last, environment);
	const passed = Math.max(0, (now - Date.parse(state.started_at ?? requested_at)) / 1000);
	const took = tookOf(deployment);
	const clock = isRunning ? formatDuration(passed) : took > 0 && formatDuration(took);
	const note = isRunning
		? usual && (passed > usual ? text.usually : text.of)(formatDuration(usual))
		: age(state.finished_at ?? requested_at);
	const share = isRunning ? (usual ? Math.min(100, (passed / usual) * 100) : 0) : 100;

	// The reason takes the place of two lines.
	const lines = outcome === 'failed' ? log.slice(2 - LINES) : log;
	return (
		<div className="grid gap-4">
			<div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5">
				<RowIcon>
					<OutcomeIcon outcome={outcome} />
				</RowIcon>
				<TwoLines
					note={
						<>
							{common.environments[environment]}, {apps.states[outcome].toLowerCase()},{' '}
							<SourceName source={source} />
						</>
					}
				>
					<Link
						href={deploymentPath(deployment)}
						className="font-medium underline-offset-4 hover:underline"
					>
						{name} <span className="font-normal text-muted">#{number}</span>
					</Link>
				</TwoLines>
				<p className="grid justify-items-end whitespace-nowrap tabular-nums">
					{clock && <b className="text-2xl leading-7 font-semibold">{clock}</b>}
					<span className="text-sm text-muted">{note}</span>
				</p>
			</div>
			<span
				aria-hidden="true"
				className={cn('block h-1.5', outcome === 'failed' ? 'border border-danger' : 'bg-selected')}
			>
				{(isRunning || outcome === 'succeeded') && (
					<i
						className={cn('bar-moves block h-full', isRunning ? 'live-stripes' : 'bg-brand')}
						style={{ width: `${share}%` }}
					/>
				)}
			</span>
			{/* The height stays, whatever is in it. */}
			<div className="grid h-27 content-start gap-0.5">
				{outcome === 'failed' && (
					<p className="mb-1.5 truncate">
						{apps.deployment.failures[failureOf(state.error_code)][0]}
					</p>
				)}
				{outcome === 'waiting' ? (
					<p className="text-sm text-muted">{text.waits}</p>
				) : (
					<code aria-label={text.log} className="grid gap-0.5 font-mono text-xs leading-5">
						{lines.map((line, index) => (
							<span
								// Lines have no name of their own, and the same one can come twice.
								key={index}
								className={cn('truncate', index < lines.length - 1 && 'text-muted')}
							>
								{line}
							</span>
						))}
					</code>
				)}
			</div>
		</div>
	);
}

type AroundProps = {
	waiting: Deployment[];
	targets?: Target[];
	isLoaded: boolean;
	nameOf: (deployment: Deployment) => string;
};

function Around({ waiting, targets, isLoaded, nameOf }: AroundProps) {
	const { overview, common } = useTexts();
	const text = overview.ground;
	const queue = useQueueNumbers();
	if (!isLoaded || !targets || !queue) return <Ghosts count={3} className="h-11" />;

	const count = (state: string) => targets.filter((target) => targetState(target) === state).length;
	const jobs = queue.running + queue.waiting + queue.failed;
	const [ready, settingUp, failed] = [count('ready'), count('configuring'), count('failed')];
	const [next] = waiting;
	return (
		<ul className="-my-2 grid flex-1 auto-rows-fr">
			<Place
				href={next ? deploymentPath(next) : '/jobs/'}
				icon={<ClockIcon size={20} weight="duotone" aria-hidden="true" />}
				title={next ? text.next(nameOf(next), next.deployment_number) : text.nothingWaits}
				empty={
					next
						? common.environments[next.environment] +
							(waiting.length > 1 ? `, ${text.andMore(waiting.length - 1)}` : '')
						: text.nothingWaitsNote
				}
			/>
			<Place
				href="/targets/"
				icon={<HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />}
				title={overview.targets(targets.length)}
				empty={text.none}
				facts={[
					ready > 0 && [
						<CheckCircleIcon key="ready" size={16} aria-hidden="true" className="text-success" />,
						text.ready(ready)
					],
					settingUp > 0 && [<Busy key="settingUp" />, text.settingUp(settingUp)],
					failed > 0 && [
						<XCircleIcon key="failed" size={16} aria-hidden="true" className="text-danger" />,
						text.failed(failed)
					]
				]}
			/>
			<Place
				href="/jobs/"
				icon={<ListChecksIcon size={20} weight="duotone" aria-hidden="true" />}
				title={jobs > 0 ? text.jobs(jobs) : text.noJobs}
				empty={text.noJobsNote}
				facts={[
					queue.running > 0 && [<Busy key="running" />, text.running(queue.running)],
					queue.waiting > 0 && [
						<ClockIcon key="waiting" size={16} aria-hidden="true" />,
						text.waiting(queue.waiting)
					],
					queue.failed > 0 && [
						<WarningIcon key="failed" size={16} aria-hidden="true" className="text-warning" />,
						text.again(queue.failed)
					]
				]}
			/>
		</ul>
	);
}

type PlaceProps = {
	href: string;
	icon: ReactNode;
	title: string;
	facts?: (false | [ReactNode, string])[];
	/** Said when there are no facts. */
	empty: ReactNode;
};

export function Place({ href, icon, title, facts = [], empty }: PlaceProps) {
	const shown = facts.filter((fact) => fact !== false);
	return (
		<li className="grid border-line not-first:border-t">
			<Link href={href} className="group flex min-h-15 items-center gap-3.5 rounded-md py-2">
				<RowIcon>{icon}</RowIcon>
				<span className="grid min-w-0 flex-1 gap-px">
					<span className="truncate font-medium underline-offset-4 group-hover:underline">
						{title}
					</span>
					<span className="flex flex-wrap gap-x-4 text-sm text-muted">
						{shown.length > 0
							? shown.map(([icon, fact]) => (
									<span key={fact} className="inline-flex items-center gap-1.5">
										{icon}
										{fact}
									</span>
								))
							: empty}
					</span>
				</span>
				<CaretRightIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />
			</Link>
		</li>
	);
}
