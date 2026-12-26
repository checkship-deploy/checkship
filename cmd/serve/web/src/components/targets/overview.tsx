'use client';

import {
	CloudIcon,
	DownloadSimpleIcon,
	GlobeIcon,
	HardDrivesIcon,
	KeyIcon,
	PackageIcon,
	PathIcon,
	PlugsIcon,
	SquaresFourIcon,
	TerminalWindowIcon,
	UserCircleIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { Icon } from '@phosphor-icons/react';
import { Logo } from '@/components/brand/logo';
import { DailyChart } from '@/components/deployments/daily-chart';
import { LastBars } from '@/components/deployments/last-bars';
import { DetailSection, Numbers } from '@/components/layout/detail';
import { ButtonLink } from '@/components/ui/button-link';
import { Checks } from '@/components/ui/checks';
import { CodeBlock } from '@/components/ui/code-block';
import { DateTime } from '@/components/ui/date-time';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { IconLink } from '@/components/ui/icon-button';
import { Path, type Step } from '@/components/ui/path';
import { Rich } from '@/components/ui/rich';
import { SettingRow } from '@/components/ui/setting-row';
import { StatusIcon } from '@/components/ui/status';
import { formatDuration } from '@/lib/dates';
import {
	deploymentOutcome,
	useApps,
	useCloudflare,
	useLastDeployments,
	useSummary,
	type Target
} from '@/lib/queries';
import {
	connection,
	movedTo,
	openedAt,
	parseAddress,
	readyMade,
	setupProblem,
	targetState,
	usesOf,
	type Use
} from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { countEnvironments, usePercent } from './facts';

export function TargetOverview({ target }: { target: Target }) {
	const { targets: text, common } = useTexts();
	const { data: apps } = useApps();
	const { data: summary, isError } = useSummary(target.id);
	const percent = usePercent();
	const uses = usesOf(apps ?? [], target.id);
	const environments = countEnvironments(uses);
	const { numbers } = text;
	const current = summary?.current;
	const isUnused = current?.deployments === 0;

	return (
		<>
			{targetState(target) === 'failed' && <Problem target={target} />}
			{current && !isUnused && (
				<Numbers
					cells={[
						{
							value: current.deployments,
							label: numbers.deployments(current.deployments),
							note: numbers.period
						},
						{
							value: percent(current.success_rate),
							label: numbers.worked,
							note: numbers.failed(current.failed)
						},
						{
							value:
								current.median_duration === null ? '–' : formatDuration(current.median_duration),
							label: numbers.usual,
							note: numbers.usualNote
						},
						{
							value: environments,
							label: numbers.environments(environments),
							note: common.applications(uses.length)
						}
					]}
				/>
			)}
			<RootAddress target={target} />
			<DetailSection icon={SquaresFourIcon} title={text.apps.title}>
				{uses.length > 0 ? (
					<ul className="-my-2 grid">
						{uses.map((use) => (
							<AppRow key={use.app.id} use={use} />
						))}
					</ul>
				) : (
					apps && <p className="text-muted">{text.apps.none}</p>
				)}
			</DetailSection>
			{!isUnused && <DailyChart summary={summary} isError={isError} />}
			<Reached target={target} uses={uses} />
		</>
	);
}

/** Where the applications are, or that checkship gives them no address. */
function RootAddress({ target }: { target: Target }) {
	const { targets: text } = useTexts();
	const { root } = text.overviewAddress;
	const made = readyMade(target.url);
	const moved = movedTo(target, openedAt());
	const address = target.url && parseAddress(target.url);
	return (
		<DetailSection label={text.address}>
			<div className="-my-3.5">
				<SettingRow
					icon={GlobeIcon}
					label={text.address}
					value={
						<Rich>
							{address
								? [
										root(`${address.protocol}//<app>.${address.host}`),
										moved ? text.overviewAddress.moved(moved) : made && text.rootMade[made]
									]
										.filter(Boolean)
										.join(' ')
								: text.overviewAddress.none}
						</Rich>
					}
					button={address ? undefined : text.overviewAddress.set}
					href={`/targets/${target.id}/settings/?change=address`}
				/>
			</div>
		</DetailSection>
	);
}

function Problem({ target }: { target: Target }) {
	const { targets: text } = useTexts();
	const { wrong } = text;
	const place = connection(target);
	const error = target.state.error_code || wrong.unknown;
	const { kind, port } = setupProblem(target.state.error_code);
	const checks: [Icon, string][] =
		kind === 'port'
			? [
					[PlugsIcon, wrong.port(port!)],
					[TerminalWindowIcon, wrong.findPort(port!)],
					[PathIcon, wrong.keepIt]
				]
			: kind === 'download'
				? [[DownloadSimpleIcon, wrong.download]]
				: place
					? [
							[HardDrivesIcon, wrong.reach(place.host, place.port)],
							[KeyIcon, wrong.key(place.user)],
							[PackageIcon, wrong.docker(place.user)]
						]
					: [[PackageIcon, wrong.localDocker]];
	return (
		<DetailSection
			icon={WarningIcon}
			title={wrong.title}
			end={<span className="text-sm text-muted">{wrong.hint}</span>}
		>
			<div className="grid grid-cols-[minmax(0,1fr)] gap-4">
				<CodeBlock isWrapped label={wrong.error} copyLabel={wrong.copy} code={error} />
				<Checks
					items={checks.map(([icon, sentence]) => [icon, <Rich key={sentence}>{sentence}</Rich>])}
				/>
				{kind === 'port' && (
					<div>
						<ButtonLink size="compact" href={`/targets/${target.id}/settings/?change=address`}>
							{wrong.changeAddress}
						</ButtonLink>
					</div>
				)}
			</div>
		</DetailSection>
	);
}

function AppRow({ use: { app, environments } }: { use: Use }) {
	const { deployments: text, common } = useTexts();
	const { data: last } = useLastDeployments(
		app.id,
		environments.length === 1 ? environments[0] : undefined
	);
	const latest = environments
		.flatMap((name) => app.latest_deployments[name] ?? [])
		.toSorted((a, b) => b.requested_at.localeCompare(a.requested_at))
		.at(0);
	const outcome = deploymentOutcome(latest?.state);

	return (
		<li className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-4 gap-y-1 border-line py-3 not-first:border-t @min-[40rem]:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_5rem_7rem_2.25rem] @min-[40rem]:py-2">
			<span className="grid min-w-0">
				<Link
					href={`/apps/${app.id}/`}
					className="truncate font-medium underline-offset-4 hover:underline"
				>
					{app.name}
				</Link>
				<span className="truncate text-sm text-muted">
					{environments.map((name) => common.environments[name]).join(', ')}
				</span>
			</span>
			<span className="flex min-w-0 items-center gap-2 @max-[40rem]:justify-self-end">
				{latest ? (
					<>
						{outcome === 'running' ? <DotMatrixLoader /> : <StatusIcon outcome={outcome} />}
						<span className="truncate">{text.status[outcome](latest.deployment_number)}</span>
					</>
				) : (
					<span className="text-muted">{text.none}</span>
				)}
			</span>
			<span className="@max-[40rem]:col-start-1">
				{last && last.length > 0 && <LastBars deployments={last} />}
			</span>
			<span className="text-right text-sm text-muted">
				{latest && <DateTime value={latest.requested_at} />}
			</span>
			{latest && (
				<span className="@max-[40rem]:col-start-3 @max-[40rem]:row-span-2 @max-[40rem]:row-start-1 @max-[40rem]:-mr-2">
					<IconLink
						href={`/apps/${app.id}/logs/?environment=${latest.environment}`}
						label={text.logsOf(app.name)}
						tooltip={text.logs}
						icon={<TerminalWindowIcon size={18} weight="duotone" aria-hidden="true" />}
					/>
				</span>
			)}
		</li>
	);
}

/** The way checkship takes to a target, and the one visitors take to what runs there. */
function Reached({ target, uses }: { target: Target; uses: Use[] }) {
	const { targets: text, common } = useTexts();
	const { reached } = text;
	const { data: cloudflare } = useCloudflare(target.id, Boolean(target.url));
	const place = connection(target);
	const state = targetState(target);
	const way = state === 'failed' ? 'broken' : state === 'configuring' ? 'busy' : undefined;
	// Docker answered when only the proxy could not be downloaded or started
	const isProxy = state === 'failed' && setupProblem(target.state.error_code).kind !== 'other';
	const toDocker = isProxy ? undefined : way;
	const after = way && 'unreachable';
	const icon = (StepIcon: Icon) => <StepIcon size={20} weight="duotone" aria-hidden="true" />;
	const checkship: Step = { icon: <Logo size={20} />, title: 'checkship' };
	const apps: Step = {
		icon: icon(SquaresFourIcon),
		title: common.applications(uses.length),
		note: uses.length > 0 ? uses.map(({ app }) => app.name).join(', ') : reached.noApps,
		way: uses.length > 0 ? after : 'unreachable'
	};
	const visitors: Step = { icon: icon(UserCircleIcon), title: reached.visitors };

	return (
		<DetailSection icon={PlugsIcon} title={reached.title}>
			<h3 className="mb-3 font-medium">{reached.byCheckship}</h3>
			<Path
				label={reached.byCheckship}
				steps={
					place
						? [
								checkship,
								{
									icon: icon(HardDrivesIcon),
									title: place.host,
									note: reached.ssh(place.user, place.port),
									way: toDocker
								},
								{
									icon: icon(PackageIcon),
									title: 'Docker',
									note: reached.runs,
									way: toDocker && after
								}
							]
						: [
								checkship,
								{
									icon: icon(PackageIcon),
									title: 'Docker',
									note: reached.sameMachine,
									way: toDocker
								}
							]
				}
			/>
			<h3 className="mt-7 mb-3 font-medium">{reached.byVisitors}</h3>
			<Path
				label={reached.byVisitors}
				steps={
					target.url
						? [
								{ ...visitors, note: <code>*.{parseAddress(target.url)?.host}</code> },
								...(cloudflare?.connected
									? [
											{
												icon: icon(CloudIcon),
												title: 'Cloudflare',
												note: cloudflare.tunnel
													? reached.tunnel(cloudflare.tunnel.connections)
													: reached.dns
											}
										]
									: []),
								{
									icon: icon(GlobeIcon),
									title: reached.proxy,
									note: reached.byProxy,
									way: isProxy ? way : after
								},
								apps
							]
						: [
								visitors,
								{ icon: icon(PathIcon), title: reached.ownProxy, note: reached.youRoute },
								apps
							]
				}
			/>
		</DetailSection>
	);
}
