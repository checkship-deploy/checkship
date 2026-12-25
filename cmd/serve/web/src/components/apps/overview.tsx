'use client';

import {
	ArrowFatLinesUpIcon,
	ArrowsClockwiseIcon,
	ClockCounterClockwiseIcon,
	CubeIcon,
	FlaskIcon,
	GitBranchIcon,
	GlobeIcon,
	LinkIcon,
	PackageIcon,
	RocketLaunchIcon,
	TerminalWindowIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { DailyChart } from '@/components/deployments/daily-chart';
import { LastBars, tookOf } from '@/components/deployments/last-bars';
import { Alert, DetailSection } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { EmptyState } from '@/components/states/empty-state';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { DataTable, TwoLines, type Column } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { RowMenu } from '@/components/ui/menu';
import { Rich } from '@/components/ui/rich';
import { Copyable, Site } from '@/components/ui/value';
import { useEnvironment, type Service } from '@/lib/app-queries';
import { bareUrl, liveUrls, socketAddresses, stateOf } from '@/lib/app-state';
import { copyText } from '@/lib/clipboard';
import { formatDuration } from '@/lib/dates';
import { failureOf } from '@/lib/deployment-logs';
import {
	ENVIRONMENTS,
	deploymentOutcome,
	useAppSummary,
	useLastDeployments,
	type Deployment,
	type Environment
} from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import { useTexts } from '@/lib/texts';
import { Access } from './access';
import { AppNumbers } from './app-numbers';
import { repositoryName } from './app-page';
import { deploymentPath, useCurrentApp } from './current-app';
import { DeployQuestion } from './deploy-question';
import { DeploymentRows } from './deployments/deployment-rows';
import { Outcome, OutcomeIcon } from './outcome';
import { ServiceAddresses } from './service-addresses';
import { SourceIcon, SourceName } from './source';

export function AppOverview() {
	const { app } = useCurrentApp();
	const { apps } = useTexts();
	const { page, overview: text, deployments } = apps;
	const { data: summary, isError } = useAppSummary(app.id);
	const { data: latest } = useLastDeployments(app.id, undefined, 5);
	const template = templateOfApp(app);
	const shown = useShown();

	if (!ENVIRONMENTS.some((name) => app.latest_deployments[name])) {
		return (
			<EmptyState
				isNested
				scene="deploy"
				title={page.first.title}
				description={page.first.reason}
				action={
					<ButtonLink
						href={`/apps/${app.id}/deployments/new/`}
						icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
					>
						{deployments.create}
					</ButtonLink>
				}
			/>
		);
	}

	const hasSockets = ENVIRONMENTS.some(
		(name) => socketAddresses(shown[name], app.name, name).length > 0
	);
	return (
		<>
			{ENVIRONMENTS.map((name) => (
				<Attention key={name} environment={name} />
			))}
			<div className="relative grid border-b border-line @min-[48rem]:grid-cols-2">
				<EnvironmentPart environment="staging" />
				<EnvironmentPart environment="production" />
				<EdgeMark />
			</div>
			{(template || hasSockets) && <Access />}
			<Services />
			<AppNumbers summary={summary} isError={isError} />
			{summary?.current.deployments !== 0 && !(isError && !summary) && (
				<DailyChart hasTime summary={summary} isError={isError} />
			)}
			{latest && (
				<DetailSection
					icon={ClockCounterClockwiseIcon}
					title={text.latest}
					end={
						<ButtonLink size="compact" href={`/apps/${app.id}/deployments/`}>
							{text.seeAll}
						</ButtonLink>
					}
				>
					<DeploymentRows deployments={latest} />
				</DetailSection>
			)}
			<div className="relative flex flex-wrap justify-between gap-x-6 gap-y-2 px-(--gutter) py-5 text-sm text-muted">
				<p className="flex min-w-0 items-center gap-2">
					{app.version_control ? (
						<>
							<GitBranchIcon size={16} aria-hidden="true" className="shrink-0" />
							<span className="min-w-0 [overflow-wrap:anywhere]">
								{repositoryName(app.version_control.url)}
							</span>
						</>
					) : (
						text.noGit
					)}
				</p>
				<p className="[overflow-wrap:anywhere]">
					{text.created} <DateTime value={app.created_at} />, {text.createdBy(app.created_by.email)}
				</p>
			</div>
		</>
	);
}

/** What each environment runs, or tried to. */
function useShown() {
	const { app } = useCurrentApp();
	return {
		production: useEnvironment(app, 'production').live,
		staging: useEnvironment(app, 'staging').live
	};
}

/** A line above everything while something runs, or when the last one failed. */
function Attention({ environment }: { environment: Environment }) {
	const { apps, common } = useTexts();
	const { overview, deployment: words } = apps;
	const text = overview.now;
	const { app } = useCurrentApp();
	const { last, live } = useEnvironment(app, environment);
	const outcome = deploymentOutcome(last?.state);
	if (!last || outcome === 'succeeded' || outcome === 'cancelled') return null;

	const number = last.deployment_number;
	const name = common.environments[environment].toLowerCase();
	const isFailed = outcome === 'failed';
	return (
		<Alert>
			<p className="flex min-w-0 gap-2.5">
				<span className="mt-0.5">
					<OutcomeIcon outcome={outcome} />
				</span>
				<span className="max-w-[80ch]">
					<Rich>{isFailed ? text.failed(number) : text[outcome](number, name)}</Rich>{' '}
					{isFailed && words.failures[failureOf(last.state.error_code)][0]}{' '}
					{live &&
						outcome !== 'waiting' &&
						(isFailed ? text.still : text.keep)(live.deployment_number)}
				</span>
			</p>
			<ButtonLink size="compact" href={deploymentPath(last)}>
				{isFailed ? text.seeWhy : text.follow}
			</ButtonLink>
		</Alert>
	);
}

function EnvironmentPart({ environment }: { environment: Environment }) {
	const { apps, common } = useTexts();
	const text = apps.overview;
	const { app, ask, setAsk } = useCurrentApp();
	const { last, live } = useEnvironment(app, environment);
	const { live: inProduction } = useEnvironment(app, 'production');
	const { data: recent = [] } = useLastDeployments(app.id, environment, 20);
	const isStaging = environment === 'staging';
	const Icon = isStaging ? FlaskIcon : GlobeIcon;
	const page = `/apps/${app.id}/`;
	const shown = live ?? last;

	if (!shown || !last) {
		return (
			<Half icon={<Icon {...HEAD_ICON} />} title={common.environments[environment]}>
				<p className="mb-5 max-w-[45ch] text-muted">{text.nothing[environment]}</p>
				<ButtonLink
					size="compact"
					href={`${page}deployments/new/?environment=${environment}`}
					icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
				>
					{text.deployTo(common.environments[environment].toLowerCase())}
				</ButtonLink>
			</Half>
		);
	}

	const number = shown.deployment_number;
	const outcome = deploymentOutcome(last.state);
	const isNewer = isStaging && live && number > (inProduction?.deployment_number ?? 0);
	const isAsked =
		ask?.kind === 'promote'
			? isStaging
			: ask?.deployment.deployment_number === live?.deployment_number;
	const reason = isStaging && promoteReason(text.promote, { last, live }, inProduction);

	return (
		<Half icon={<Icon {...HEAD_ICON} />} title={common.environments[environment]}>
			<p className="flex flex-wrap items-center gap-x-3 gap-y-1">
				<Link
					href={deploymentPath(shown)}
					className="text-xl font-semibold underline-offset-4 hover:underline"
				>
					#{number}
				</Link>
				<Outcome outcome={live ? 'succeeded' : outcome}>{live && text.live}</Outcome>
			</p>
			{live && live !== last && outcome !== 'succeeded' && (
				<p className="mt-2 flex gap-2 text-muted">
					<span className="mt-0.5">
						<OutcomeIcon outcome={outcome} />
					</span>
					<span>
						<Link href={deploymentPath(last)} className="underline underline-offset-4">
							#{last.deployment_number}
						</Link>{' '}
						{text.last[outcome](number)}
					</span>
				</p>
			)}
			<Facts environment={environment} deployment={shown} isLive={Boolean(live)} recent={recent} />
			{reason && ask?.kind !== 'promote' && (
				<p className="mt-4 flex gap-2 text-sm text-muted">
					<ArrowFatLinesUpIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
					{reason}
				</p>
			)}
			<div className="mt-5">
				{ask && isAsked ? (
					<DeployQuestion ask={ask} />
				) : (
					live && (
						<div className="flex flex-wrap gap-3">
							{isNewer && (
								<Button
									size="compact"
									icon={<ArrowFatLinesUpIcon size={16} aria-hidden="true" />}
									onClick={() => setAsk({ kind: 'promote', deployment: live })}
								>
									{apps.deploy.promote}
								</Button>
							)}
							<ButtonLink
								size="compact"
								href={`${page}logs/?environment=${environment}`}
								icon={<TerminalWindowIcon size={16} aria-hidden="true" />}
							>
								{text.logs}
							</ButtonLink>
							<Button
								size="compact"
								icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
								onClick={() => setAsk({ kind: 'redeploy', deployment: live })}
							>
								{apps.deploy.redeploy}
							</Button>
						</div>
					)
				)}
			</div>
		</Half>
	);
}

const HEAD_ICON = {
	size: 20,
	weight: 'duotone',
	'aria-hidden': true,
	className: 'text-muted'
} as const;

const Half = ({
	icon,
	title,
	children
}: {
	icon: ReactNode;
	title: string;
	children: ReactNode;
}) => (
	<section
		aria-label={title}
		className="min-w-0 border-line px-(--gutter) py-(--header-space) not-first-of-type:@max-[48rem]:border-t last-of-type:@min-[48rem]:border-l last-of-type:@min-[48rem]:pl-8"
	>
		<h2 className="mb-3 flex items-center gap-2.5 text-lg font-semibold">
			{icon}
			{title}
		</h2>
		{children}
	</section>
);

type Reasons = ReturnType<typeof useTexts>['apps']['overview']['promote'];

/** Why staging has something for production, or not. */
function promoteReason(
	text: Reasons,
	{ last, live }: { last?: Deployment; live?: Deployment },
	production?: Deployment
) {
	const outcome = deploymentOutcome(last?.state);
	if (!last) return undefined;
	const isNewer = live && live.deployment_number > (production?.deployment_number ?? 0);
	const isPending = outcome === 'running' || outcome === 'waiting';
	if (isPending && !isNewer) return text.soon(last.deployment_number);
	if (outcome === 'failed' && !isNewer) return text.failed(last.deployment_number);
	if (!live) return undefined;
	if (!production) return text.first;
	const number = production.deployment_number;
	if (isNewer) return text.newer(number);
	const commit = ({ source }: Deployment) =>
		source.discriminator === 'git' ? source.data.hash : undefined;
	return commit(live) && commit(live) === commit(production)
		? text.same(number)
		: text.older(number);
}

type FactsProps = {
	environment: Environment;
	deployment: NonNullable<ReturnType<typeof useEnvironment>['last']>;
	isLive: boolean;
	recent: Deployment[];
};

function Facts({ environment, deployment, isLive, recent }: FactsProps) {
	const { facts, ...text } = useTexts().apps.overview;
	const { app } = useCurrentApp();
	const template = templateOfApp(app);
	const { target } = app[environment];
	const [main, ...also] = isLive && !template?.noWebPage ? liveUrls(deployment) : [];
	const sockets = isLive ? socketAddresses(deployment, app.name, environment) : [];
	const took = tookOf(deployment);

	const rows: [string, ReactNode][] = [];
	if (main) rows.push([facts.address, <Site key="main" url={main} />]);
	if (also.length > 0) {
		rows.push([
			facts.also,
			<span key="also" className="grid justify-items-start gap-1">
				{also.map((url) => (
					<Site key={url} url={url} />
				))}
			</span>
		]);
	}
	if (isLive && !main && sockets.length === 0) {
		rows.push([
			facts.address,
			<span key="none" className="text-muted">
				{target.url ? text.noAddress : text.ownProxy}
			</span>
		]);
	}
	for (const { outside, inside } of sockets) {
		if (outside) {
			rows.push([
				facts.outside,
				<Copyable key={outside} name={facts.outside} value={bareUrl(outside)} />
			]);
		}
		rows.push([facts.inside, <Copyable key={inside} name={facts.inside} value={inside} />]);
	}
	const { id, name } = deployment.target;
	rows.push(
		[
			facts.target,
			name ? (
				<Link
					key="target"
					href={`/targets/${id}/`}
					className="font-medium underline-offset-4 hover:underline"
				>
					{name}
				</Link>
			) : (
				text.deletedTarget
			)
		],
		[
			facts.source,
			<span key="source" className="flex min-w-0 items-baseline gap-2">
				<SourceIcon source={deployment.source} />
				<SourceName source={deployment.source} />
			</span>
		],
		[
			facts.deployed,
			<span key="deployed">
				<DateTime value={deployment.requested_at} />
				{took > 0 && `, ${text.took(formatDuration(took))}`}
			</span>
		],
		[facts.by, deployment.requested_by.email]
	);
	if (recent.length > 1) {
		rows.push([
			facts.last,
			<LastBars
				key="last"
				deployments={recent}
				live={stateOf(recent, environment).live?.deployment_number}
			/>
		]);
	}

	return (
		<dl className="mt-4 grid gap-y-2">
			{rows.map(([name, value], index) => (
				<div
					key={index}
					className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-baseline gap-x-4 @max-[26rem]:grid-cols-1"
				>
					<dt className="text-muted">{name}</dt>
					<dd className="min-w-0 [overflow-wrap:anywhere]">{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** Everything that runs, side by side for both environments. */
function Services() {
	const { apps, common } = useTexts();
	const { services: text } = apps.overview;
	const { app } = useCurrentApp();
	const note = useNote();
	const shown = useShown();
	const found = new Map<string, Service>();
	for (const name of ENVIRONMENTS) {
		for (const service of shown[name]?.state.services ?? []) {
			if (!found.has(service.name)) found.set(service.name, service);
		}
	}
	if (found.size === 0) return null;

	const serviceIn = (environment: Environment, name: string) =>
		shown[environment]?.state.services?.find((one) => one.name === name);
	const copy = async (value: string) =>
		note((await copyText(value)) ? text.copied(value) : text.refused(value));

	const environment = (name: Environment, width: string): Column<Service> => ({
		label: common.environments[name],
		width,
		cell: (service) => (
			<span className="grid gap-1">
				<span className="text-sm text-muted @min-[48rem]:hidden">{common.environments[name]}</span>
				<ServiceAddresses
					app={app}
					service={serviceIn(name, service.name)}
					deployment={shown[name]}
				/>
			</span>
		)
	});

	return (
		<section aria-labelledby="services">
			<h2
				id="services"
				className="flex items-center gap-2.5 px-(--gutter) pt-(--header-space) pb-2 text-lg font-semibold"
			>
				<CubeIcon {...HEAD_ICON} />
				{text.title}
			</h2>
			<DataTable
				label={text.title}
				rows={[...found.values()]}
				rowKey={({ name }) => name}
				columns={[
					{
						label: text.name,
						cell: ({ name, image }) => (
							<TwoLines note={<code className="font-mono text-xs">{image}</code>}>
								<span className="font-medium">{name}</span>
							</TwoLines>
						)
					},
					environment('production', '34%'),
					environment('staging', '30%'),
					{
						label: text.actions,
						width: '5.5rem',
						isActions: true,
						cell: ({ name, image }) => (
							<RowMenu
								of={name}
								groups={[
									[
										...ENVIRONMENTS.map(
											(environment) =>
												serviceIn(environment, name) && {
													icon: TerminalWindowIcon,
													label: `${apps.overview.logs}, ${common.environments[environment].toLowerCase()}`,
													href: `/apps/${app.id}/logs/?environment=${environment}&service=${encodeURIComponent(name)}`
												}
										),
										...ENVIRONMENTS.map((environment) => {
											const url = serviceIn(environment, name)?.urls?.[0];
											return (
												url !== undefined && {
													icon: LinkIcon,
													label: text.copyAddress(common.environments[environment].toLowerCase()),
													onSelect: () => void copy(url)
												}
											);
										}),
										{
											icon: PackageIcon,
											label: text.copyImage,
											onSelect: () => void copy(image)
										}
									]
								]}
							/>
						)
					}
				]}
			/>
		</section>
	);
}
