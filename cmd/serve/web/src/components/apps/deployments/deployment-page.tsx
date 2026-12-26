'use client';

import {
	ArchiveIcon,
	ArrowFatLinesUpIcon,
	ArrowsClockwiseIcon,
	CubeIcon,
	FileCodeIcon,
	GitBranchIcon,
	GitCommitIcon,
	GlobeIcon,
	HardDriveIcon,
	HardDrivesIcon,
	KeyIcon,
	LinkIcon,
	PackageIcon,
	PathIcon,
	ProhibitIcon,
	TerminalWindowIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { repositoryName } from '@/components/apps/app-page';
import { deploymentPath, useCurrentApp } from '@/components/apps/current-app';
import { DeployAlert } from '@/components/apps/deploy-question';
import { Outcome } from '@/components/apps/outcome';
import { ServiceAddresses } from '@/components/apps/service-addresses';
import { SourceIcon, SourceName } from '@/components/apps/source';
import { tookOf } from '@/components/deployments/last-bars';
import {
	Alert,
	DetailHeader,
	DetailLoader,
	DetailSection,
	Numbers,
	type NumberCell
} from '@/components/layout/detail';
import { LoadFailed } from '@/components/states/problems';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Checks } from '@/components/ui/checks';
import { CodeBlock } from '@/components/ui/code-block';
import { CopyButton } from '@/components/ui/copy-button';
import { DateTime } from '@/components/ui/date-time';
import { Path } from '@/components/ui/path';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { Copyable, Site } from '@/components/ui/value';
import { api, ApiError } from '@/lib/api';
import {
	isUnfinished,
	useDeployment,
	useEnvironment,
	type DeploymentDetail
} from '@/lib/app-queries';
import { addressesOf, liveUrls, socketAddresses } from '@/lib/app-state';
import { formatDuration } from '@/lib/dates';
import { failureOf, lastError, readLines, type Failure } from '@/lib/deployment-logs';
import { deploymentOutcome } from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import { useTexts } from '@/lib/texts';
import { useDeploymentLog, type DeploymentLog as Log } from '@/lib/use-deployment-log';
import { useNow } from '@/lib/use-now';
import { DeploymentLog } from './deployment-log';

export function DeploymentPage() {
	const { deployment: text, deployments, page } = useTexts().apps;
	const { app } = useCurrentApp();
	const { number } = useParams<{ number: string }>();
	const list = `/apps/${app.id}/deployments/`;
	const isNumber = /^\d+$/.test(number);
	const { data, error, isFetching, refetch } = useDeployment(app.id, Number(number), isNumber);

	if (!isNumber || (error instanceof ApiError && error.code === 'not_found')) {
		return (
			<DetailHeader
				isNested
				title={deployments.notFound}
				actions={<ButtonLink href={list}>{deployments.all}</ButtonLink>}
			>
				{deployments.notFoundReason(app.name, number)}
			</DetailHeader>
		);
	}
	if (!data) {
		return error ? (
			<LoadFailed
				isNested
				title={text.failed}
				reason={page.failedReason}
				isRetrying={isFetching}
				onRetry={refetch}
			/>
		) : (
			<div role="status">
				<span className="sr-only">{text.loading}</span>
				<DetailLoader />
			</div>
		);
	}
	// A deployment that never started wrote nothing.
	const hasLog = Boolean(data.state.started_at) || deploymentOutcome(data.state) === 'failed';
	return (
		<>
			<Header key={number} deployment={data} />
			{hasLog ? <WithLog key={`log-${number}`} deployment={data} /> : <Details deployment={data} />}
		</>
	);
}

function Header({ deployment }: { deployment: DeploymentDetail }) {
	const { apps, common } = useTexts();
	const { deployment: text, deploy } = apps;
	const client = useQueryClient();
	const { app, ask, setAsk } = useCurrentApp();
	const { deployment_number: number, environment, state } = deployment;
	const { last, live } = useEnvironment(app, environment);
	const [cancelling, setCancelling] = useState<'asked' | 'sent' | 'late'>();
	const outcome = deploymentOutcome(state);
	const isRunning = isUnfinished(deployment);
	const isLive = live?.deployment_number === number;
	// The last one when it is live and the next ones didn't work, else what took its place.
	const other = isLive ? last : live;
	const newer = other && other.deployment_number > number ? other : undefined;
	const name = common.environments[environment];
	const isAsked = ask?.deployment.deployment_number === number;
	const isAsking = isAsked || (cancelling === 'asked' && isRunning);

	const cancel = async () => {
		const path = `/apps/${app.id}/deployments/${number}`;
		try {
			await api('POST', `${path}/cancel`);
			setCancelling('sent');
		} catch (error) {
			if (!(error instanceof ApiError) || error.code !== 'deployment_not_cancellable') throw error;
			setCancelling('late');
		}
		await client.invalidateQueries({ queryKey: ['apps'] });
	};

	return (
		<>
			<DetailHeader
				isNested
				title={`#${number}`}
				actions={
					!isAsking && (
						<>
							{isRunning ? (
								<Button
									variant="danger"
									icon={<ProhibitIcon size={16} aria-hidden="true" />}
									isLoading={cancelling === 'sent'}
									loadingLabel={text.cancelling}
									onClick={() => setCancelling('asked')}
								>
									{text.cancel}
								</Button>
							) : (
								<>
									{environment === 'staging' && outcome === 'succeeded' && (
										<Button
											icon={<ArrowFatLinesUpIcon size={16} aria-hidden="true" />}
											onClick={() => setAsk({ kind: 'promote', deployment })}
										>
											{deploy.promote}
										</Button>
									)}
									<Button
										icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
										onClick={() => setAsk({ kind: 'redeploy', deployment })}
									>
										{deploy.redeploy}
									</Button>
								</>
							)}
							<CopyButton
								label={text.copyLink(number)}
								value={`${window.location.origin}${deploymentPath(deployment)}`}
								icon={<LinkIcon size={16} aria-hidden="true" />}
							/>
						</>
					)
				}
			>
				<span role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<span className="flex text-foreground">
						<Outcome outcome={outcome} />
					</span>
					{isLive && <span className="text-foreground">{apps.deployments.liveNow}</span>}
					<span className="text-foreground">{name}</span>
					<DateTime value={state.finished_at ?? state.started_at ?? deployment.requested_at} />
				</span>
			</DetailHeader>
			{ask && isAsked && <DeployAlert ask={ask} />}
			{cancelling === 'asked' && isRunning && (
				<Alert>
					<Question
						text={
							outcome === 'waiting' ? (
								<Rich>{text.cancelWaiting(number)}</Rich>
							) : (
								<>
									<Rich>{text.cancelRunning(number, name.toLowerCase())}</Rich>{' '}
									{live && text.goBack(live.deployment_number)}
								</>
							)
						}
						confirm={text.cancelConfirm}
						confirming={text.cancelling}
						keep={text.keep}
						onConfirm={cancel}
						onCancel={() => setCancelling(undefined)}
					/>
				</Alert>
			)}
			{cancelling === 'late' && (
				<Alert>
					<p role="status">{text.tooLate(number)}</p>
				</Alert>
			)}
			{newer && !isRunning && (
				<Alert>
					<p>{isLive ? text.notLive(newer.deployment_number) : text.older(name)}</p>
					<ButtonLink size="compact" href={deploymentPath(newer)}>
						{text.goTo(newer.deployment_number)}
					</ButtonLink>
				</Alert>
			)}
		</>
	);
}

function WithLog({ deployment }: { deployment: DeploymentDetail }) {
	const { app_id, deployment_number } = deployment;
	const log = useDeploymentLog(app_id, deployment_number, isUnfinished(deployment));
	return <Details deployment={deployment} log={log} />;
}

function Details({ deployment, log }: { deployment: DeploymentDetail; log?: Log }) {
	const { deployment: text } = useTexts().apps;
	const { app } = useCurrentApp();
	const outcome = deploymentOutcome(deployment.state);
	const services = deployment.state.services ?? [];

	return (
		<>
			{outcome === 'failed' && <Problem deployment={deployment} log={log} />}
			{outcome === 'cancelled' && (
				<DetailSection icon={ProhibitIcon} title={text.wasCancelled}>
					<p className="max-w-[65ch]">
						{deployment.state.started_at ? text.cancelledRunning : text.cancelledWaiting}
					</p>
				</DetailSection>
			)}
			<Times deployment={deployment} />
			{log ? (
				<DeploymentLog
					log={log}
					file={`${app.name}-${deployment.deployment_number}.log`}
					isRunning={isUnfinished(deployment)}
				/>
			) : (
				<DetailSection icon={TerminalWindowIcon} title={text.log.title}>
					<p className="text-muted">{outcome === 'waiting' ? text.log.soon : text.log.nothing}</p>
				</DetailSection>
			)}
			<Way deployment={deployment} />
			{outcome === 'succeeded' && services.length > 0 && (
				<DetailSection icon={CubeIcon} title={text.services}>
					<ul className="-my-2 grid">
						{services.map((service) => (
							<li
								key={service.name}
								className="grid items-center gap-x-6 gap-y-1 border-line py-3 not-first:border-t @min-[40rem]:grid-cols-2"
							>
								<span className="grid min-w-0">
									<span className="font-medium">{service.name}</span>
									<code className="font-mono text-xs text-muted [overflow-wrap:anywhere]">
										{service.image}
									</code>
								</span>
								<ServiceAddresses app={app} service={service} deployment={deployment} />
							</li>
						))}
					</ul>
					{services.some((service) => addressesOf(service).some(({ isDefault }) => isDefault)) && (
						<p className="mt-4 text-sm text-muted">{text.addresses}</p>
					)}
				</DetailSection>
			)}
		</>
	);
}

const CHECK_ICONS: Record<Failure, Icon[]> = {
	build: [TerminalWindowIcon, GitBranchIcon],
	image: [PackageIcon, KeyIcon],
	start: [TerminalWindowIcon, HardDrivesIcon],
	clone: [GitBranchIcon, KeyIcon],
	commit: [GitCommitIcon],
	checkout: [TerminalWindowIcon, HardDriveIcon],
	noFile: [FileCodeIcon],
	badFile: [FileCodeIcon],
	archive: [ArchiveIcon],
	archiveGone: [ArchiveIcon],
	disk: [HardDriveIcon],
	target: [HardDrivesIcon],
	targetBusy: [ArrowsClockwiseIcon],
	targetLost: [HardDrivesIcon, HardDrivesIcon],
	moved: [ArrowsClockwiseIcon],
	helper: [HardDrivesIcon],
	restarted: [ArrowsClockwiseIcon],
	other: [TerminalWindowIcon]
};

/** Why it failed: in words, as it was said, and what to check. */
function Problem({ deployment, log }: { deployment: DeploymentDetail; log?: Log }) {
	const { deployment: text, overview } = useTexts().apps;
	const { app } = useCurrentApp();
	const { live } = useEnvironment(app, deployment.environment);
	const code = deployment.state.error_code;
	const said = lastError(readLines(log?.text ?? ''));
	const failure = failureOf(code, said);
	const [reason, ...checks] = text.failures[failure];

	return (
		<DetailSection
			icon={WarningIcon}
			title={text.wrong}
			end={code && <code className="font-mono text-sm text-muted">{code}</code>}
		>
			<div className="grid grid-cols-[minmax(0,1fr)] gap-4">
				<p className="max-w-[65ch]">
					{reason} {live && overview.now.still(live.deployment_number)}
				</p>
				{said && said !== code && (
					<CodeBlock isWrapped label={text.error} copyLabel={text.copyError} code={said} />
				)}
				<Checks items={checks.map((check, index) => [CHECK_ICONS[failure][index], check])} />
			</div>
		</DetailSection>
	);
}

/** When it was asked for, and how long it waited and ran. */
function Times({ deployment }: { deployment: DeploymentDetail }) {
	const { apps, locale } = useTexts();
	const { deployment: text } = apps;
	const { requested_at, requested_by, state } = deployment;
	const isRunning = isUnfinished(deployment);
	const now = useNow(isRunning);
	const clock = (time: string) =>
		new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(time));
	const seconds = (from: string, to?: string | null) =>
		formatDuration(((to ? Date.parse(to) : now) - Date.parse(from)) / 1000);

	const cells: NumberCell[] = [
		{ value: clock(requested_at), label: text.queued, note: requested_by.email.split('@')[0] },
		{ value: seconds(requested_at, state.started_at ?? state.finished_at), label: text.waited }
	];
	if (state.started_at) {
		cells.push({
			value: isRunning ? seconds(state.started_at) : formatDuration(tookOf(deployment)),
			label: isRunning ? text.soFar : text.ran,
			note: state.finished_at && text.ended(clock(state.finished_at))
		});
	}
	return <Numbers cells={cells} />;
}

/** From where the code was to where it answers, and where it stopped. */
function Way({ deployment }: { deployment: DeploymentDetail }) {
	const { apps, common } = useTexts();
	const { deployment: words, overview } = apps;
	const text = words.way;
	const { app } = useCurrentApp();
	const { source, target, environment, state } = deployment;
	const { live } = useEnvironment(app, environment);
	const outcome = deploymentOutcome(state);
	const template = templateOfApp(app);
	const [url] = template?.noWebPage ? [] : liveUrls(deployment);
	const [socket] = socketAddresses(deployment, app.name, environment);
	const succeeded = outcome === 'succeeded';
	const { discriminator: kind } = source;

	let end: ReactNode = common.environments[environment];
	if (succeeded && url) end = <Site url={url} />;
	else if (succeeded && socket) end = <Copyable name={socket.inside} value={socket.inside} />;

	return (
		<DetailSection icon={PathIcon} title={text.title}>
			<Path
				label={text.title}
				steps={[
					{
						icon: <SourceIcon source={source} size={20} />,
						title: <SourceName source={source} />,
						note:
							kind === 'git'
								? app.version_control && repositoryName(app.version_control.url)
								: kind === 'archive' && text.archive
					},
					{
						icon: <HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />,
						title: target.name ? (
							<Link href={`/targets/${target.id}/`} className="underline-offset-4 hover:underline">
								{target.name}
							</Link>
						) : (
							overview.deletedTarget
						),
						note: !target.name ? text.gone : outcome === 'running' ? text.building : text.builds,
						way:
							outcome === 'failed'
								? 'broken'
								: outcome === 'running'
									? 'busy'
									: succeeded
										? undefined
										: 'unreachable'
					},
					{
						icon: <GlobeIcon size={20} weight="duotone" aria-hidden="true" />,
						title: end,
						note: succeeded
							? url && text.open
							: live
								? text.still(live.deployment_number)
								: apps.deployments.nothing,
						way: succeeded ? undefined : 'unreachable'
					}
				]}
			/>
		</DetailSection>
	);
}
