'use client';

import {
	ArrowSquareOutIcon,
	ArrowsClockwiseIcon,
	BookOpenIcon,
	CaretRightIcon,
	DesktopIcon,
	HardDrivesIcon,
	HourglassIcon,
	ListChecksIcon,
	ListNumbersIcon,
	ProhibitIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/brand/logo';
import { Alert, DetailHeader, DetailSection, Numbers } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Checks } from '@/components/ui/checks';
import { CodeBlock } from '@/components/ui/code-block';
import { Facts } from '@/components/ui/facts';
import { Path } from '@/components/ui/path';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { api } from '@/lib/api';
import { formatDuration } from '@/lib/dates';
import {
	canCancel,
	hasRule,
	jobsAhead,
	prettyData,
	secondsBetween,
	type JobRule
} from '@/lib/jobs';
import { TARGET_FAILED, type Job } from '@/lib/queries';
import { connection } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { JOB_ICONS, JobStateIcon, useNamed, useQueue } from './queue';

const RULES: [Exclude<JobRule, 'notOnceStarted'>, Icon][] = [
	['keepsOrder', ListChecksIcon],
	['waits', HourglassIcon],
	['cancellable', ProhibitIcon],
	['replaced', ArrowsClockwiseIcon]
];

/** It ran, or was cancelled: the server doesn't keep finished jobs. */
export function JobDone() {
	const { jobs: text } = useTexts();
	return (
		<DetailHeader
			title={text.done}
			actions={<ButtonLink href="/jobs/">{text.seeQueue}</ButtonLink>}
		>
			<p role="status">{text.doneReason}</p>
		</DetailHeader>
	);
}

export function JobPage({ job }: { job: Job }) {
	const { jobs: text, common, locale } = useTexts();
	const { jobs, now } = useQueue();
	const named = useNamed();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const [isAsking, setIsAsking] = useState(false);

	const { state, kind, name, about, appPage, isDeployment, target } = named(job);
	const line = jobsAhead(job, jobs);
	const ahead = line.at(0);
	const wait = secondsBetween(now, job.not_before);
	const isBackup = kind.includes('backup') || kind.includes('volumes') || kind.includes('storage');
	const JobIcon = JOB_ICONS[kind];
	const AheadIcon = JOB_ICONS[ahead ? named(ahead).kind : kind];
	const ownWay = ahead && ('unreachable' as const);
	const TargetIcon = target && connection(target) ? HardDrivesIcon : DesktopIcon;
	const isTargetDown = target?.state.status === TARGET_FAILED;

	const cancel = async () => {
		await api('DELETE', `/jobs/${job.id}`);
		note(text.cancelled(name), '/jobs/');
		router.push('/jobs/');
		await client.invalidateQueries({ queryKey: ['jobs'] });
	};

	const openIcon = <ArrowSquareOutIcon size={16} aria-hidden="true" />;
	const open = appPage ? (
		<ButtonLink href={appPage} icon={openIcon}>
			{isDeployment ? text.open.deployment : text.open.app}
		</ButtonLink>
	) : target ? (
		<ButtonLink href={`/targets/${target.id}/`} icon={openIcon}>
			{text.open.target}
		</ButtonLink>
	) : (
		isBackup && (
			<ButtonLink href="/backups/" icon={openIcon}>
				{text.open.backups}
			</ButtonLink>
		)
	);
	const isCancellable = canCancel(job);

	return (
		<>
			<DetailHeader
				title={name}
				actions={
					!isAsking &&
					(open || isCancellable) && (
						<>
							{open}
							{isCancellable && (
								<Button variant="danger" onClick={() => setIsAsking(true)}>
									{text.cancel}
								</Button>
							)}
						</>
					)
				}
			>
				<div role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<span className="flex items-center gap-2 text-foreground">
						<JobStateIcon state={state} />
						{text.states[state]}
					</span>
					<span>{about}</span>
				</div>
			</DetailHeader>
			{isAsking && (
				<Alert>
					<Question
						text={<Rich>{text.cancelQuestion(name)}</Rich>}
						confirm={text.cancel}
						confirming={text.cancelling}
						keep={text.keep}
						refusals={{ not_found: text.gone, job_already_started: text.started }}
						onConfirm={cancel}
						onCancel={() => setIsAsking(false)}
					/>
				</Alert>
			)}
			{job.error_code && (
				<DetailSection
					icon={WarningIcon}
					title={text.why}
					end={
						<span className="text-sm text-muted tabular-nums">
							{wait > 0 ? text.nextTry(formatDuration(wait)) : text.tryingNow}
						</span>
					}
				>
					<div className="grid gap-4">
						<p>{isTargetDown ? text.whyTarget(target.name) : text.whyOther}</p>
						<CodeBlock
							isWrapped
							label={text.error}
							copyLabel={text.copyError}
							code={job.error_code}
						/>
						<p>
							{text.retries}{' '}
							{isTargetDown && (
								<Link href={`/targets/${target.id}/`} className="underline underline-offset-4">
									{text.fixFirst(target.name)}
								</Link>
							)}
						</p>
					</div>
				</DetailSection>
			)}
			<DetailSection icon={ListNumbersIcon} title={text.stands}>
				<Path
					label={text.stands}
					steps={[
						...(ahead
							? [
									{
										icon: <AheadIcon size={20} weight="duotone" aria-hidden="true" />,
										title: <PathLink href={`/jobs/${ahead.id}/`}>{named(ahead).name}</PathLink>,
										note: text.mustFinish,
										way: 'busy' as const
									}
								]
							: []),
						kind === 'configure_target'
							? { icon: <Logo size={20} />, title: 'checkship', note: text.setsUp, way: ownWay }
							: {
									icon: <JobIcon size={20} weight="duotone" aria-hidden="true" />,
									title: name,
									note: text.thisJob,
									way: ownWay
								},
						...(target
							? [
									{
										icon: <TargetIcon size={20} weight="duotone" aria-hidden="true" />,
										title: <PathLink href={`/targets/${target.id}/`}>{target.name}</PathLink>,
										note: kind.endsWith('_target') ? text.itsTarget : text.runsThere,
										way: isTargetDown
											? ('broken' as const)
											: state === 'running'
												? ('busy' as const)
												: ('unreachable' as const)
									}
								]
							: [])
					]}
				/>
			</DetailSection>
			<Numbers
				cells={[
					{
						value: new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(
							new Date(job.queued_at)
						),
						label: text.queued,
						note: common.ago(formatDuration(secondsBetween(job.queued_at, now), true))
					},
					...(state === 'failed'
						? [{ value: wait > 0 ? formatDuration(wait) : text.now, label: text.toNextTry }]
						: state === 'waiting'
							? [{ value: line.length, label: text.ahead, note: ahead ? '' : text.aheadNone }]
							: [])
				]}
			/>
			{RULES.some(([rule]) => hasRule(job, rule)) && (
				<DetailSection icon={BookOpenIcon} title={text.rules}>
					<Checks
						items={RULES.filter(([rule]) => hasRule(job, rule)).map(([rule, icon]) => [
							icon,
							text.rule[rule]
						])}
					/>
				</DetailSection>
			)}
			<Technical job={job} />
		</>
	);
}

const PathLink = ({ href, children }: { href: string; children: string }) => (
	<Link href={href} className="underline-offset-4 hover:underline">
		{children}
	</Link>
);

function Technical({ job }: { job: Job }) {
	const { jobs: text } = useTexts();
	return (
		<details className="group border-b border-line px-(--gutter) open:pb-(--header-space)">
			<summary className="flex h-14 list-none items-center gap-2.5 text-muted transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden">
				<CaretRightIcon size={16} aria-hidden="true" className="group-open:rotate-90" />
				{text.details}
			</summary>
			<div className="grid gap-4">
				<Facts
					facts={[
						[text.group, <code key="group">{job.group}</code>],
						[text.resource, <code key="resource">{job.resource_id}</code>]
					]}
				/>
				<CodeBlock
					label={text.data}
					copyLabel={text.copyData}
					code={prettyData(job.message_data)}
				/>
			</div>
		</details>
	);
}
