'use client';

import {
	GearSixIcon,
	KeyIcon,
	LinkIcon,
	RocketLaunchIcon,
	TerminalWindowIcon,
	TrashIcon
} from '@phosphor-icons/react/ssr';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';
import { LastBars } from '@/components/deployments/last-bars';
import { EdgeMark, PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed } from '@/components/states/problems';
import { Button } from '@/components/ui/button';
import { DataTable, TwoLines, type Column } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { LinkOut } from '@/components/ui/link-out';
import { RowMenu } from '@/components/ui/menu';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select-field';
import { useNote } from '@/components/layout/panes';
import { RowIcon, RowIconGhost } from '@/components/ui/row-icon';
import { api } from '@/lib/api';
import type { DeploymentDetail } from '@/lib/app-queries';
import { bareUrl, liveUrls, socketAddresses, stateOf } from '@/lib/app-state';
import { appUrl } from '@/lib/app-url';
import { copyText } from '@/lib/clipboard';
import { DOCS } from '@/lib/links';
import {
	ENVIRONMENTS,
	deploymentOutcome,
	useApps,
	useQueuedJobs,
	type App,
	type Deployment,
	type Environment
} from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import { hasWebPage } from '@/lib/templates/values';
import { useTexts } from '@/lib/texts';
import { AppMark } from './mark';
import { NewAppMenu } from './new-app-menu';
import { Outcome } from './outcome';
import { RemoveApp } from './remove-app';

/** Where an application answers: a web address, or the one of a database. */
export function addressOf(app: App) {
	const template = templateOfApp(app);
	const found = ENVIRONMENTS.map((name) => {
		const deployment = app.latest_deployments[name] as DeploymentDetail | undefined;
		return {
			url: template?.noWebPage ? undefined : liveUrls(deployment)[0],
			socket: socketAddresses(deployment, app.name, name)[0]
		};
	});
	const socket = found.find(({ socket }) => socket)?.socket;
	const { production } = app.latest_deployments;
	return {
		url:
			found.find(({ url }) => url)?.url ??
			// The last one didn't work, and doesn't say where the one before it answers.
			(production && !socket && (!template || hasWebPage(template))
				? appUrl(app.production_target.url, app.name)
				: undefined),
		socket,
		template
	};
}

export function AppList() {
	const { apps: text, common } = useTexts();
	const note = useNote();
	const { data: apps, isError, isFetching, refetch } = useApps();
	const { data: jobs = 0 } = useQueuedJobs();
	const [query, setQuery] = useState('');
	const [target, setTarget] = useState('');
	const [asked, setAsked] = useState('');

	if (!apps && isError) {
		return (
			<LoadFailed
				title={text.failed}
				reason={text.failedReason}
				isRetrying={isFetching}
				onRetry={refetch}
			/>
		);
	}
	if (apps?.length === 0) {
		return (
			<EmptyState
				scene="first"
				title={text.empty}
				description={text.emptyReason}
				action={
					<div className="flex flex-wrap items-center gap-x-6 gap-y-3">
						<NewAppMenu />
						<LinkOut href={`${DOCS}/guide/quickstart.html`}>{text.quickstart}</LinkOut>
					</div>
				}
			/>
		);
	}

	const targets = [
		...new Map(
			(apps ?? []).flatMap((app) =>
				[app.production_target, app.staging_target].map(({ id, name }) => [id, name] as const)
			)
		)
	].sort(([, a], [, b]) => a.localeCompare(b));
	const wanted = query.trim().toLowerCase();
	const shown = (apps ?? []).filter(
		(app) =>
			app.name.toLowerCase().includes(wanted) &&
			(!target || app.production_target.id === target || app.staging_target.id === target)
	);
	const failed = (apps ?? []).filter(
		({ latest_deployments: { production } }) =>
			production && deploymentOutcome(production.state) === 'failed'
	).length;

	const copy = async (address: string) => {
		const { copied, refused } = text.menu;
		note((await copyText(address)) ? copied : refused(address));
	};

	const environment = (name: Environment): Column<App> => ({
		label: common.environments[name],
		width: '12rem',
		cell: (app) =>
			app.cleanup_requested_at ? (
				name === 'production' && (
					<span aria-busy="true" className="flex items-center gap-2">
						<DotMatrixLoader />
						{text.page.deleting}
					</span>
				)
			) : (
				<Latest name={name} app={app} />
			)
	});

	const columns: Column<App>[] = [
		{
			label: text.columns.name,
			cell: (app) => {
				const { url, socket, template } = addressOf(app);
				const address = url ? bareUrl(url) : socket && bareUrl(socket.outside ?? socket.inside);
				return (
					<span className="flex items-center gap-3.5">
						<RowIcon>
							<AppMark app={app} />
						</RowIcon>
						<TwoLines
							note={
								app.cleanup_requested_at
									? text.row.deleting
									: (address ?? (template?.noWebPage ? text.row.noPage : text.row.noAddress))
							}
						>
							<Link
								href={`/apps/${app.id}/`}
								className="font-medium underline-offset-4 hover:underline"
							>
								{app.name}
							</Link>
						</TwoLines>
					</span>
				);
			}
		},
		environment('production'),
		environment('staging'),
		{
			label: text.target,
			width: '9rem',
			isWide: true,
			cell: (app) => (
				<span className="block truncate text-muted">
					{[...new Set([app.production_target.name, app.staging_target.name])].join(', ')}
				</span>
			)
		},
		{
			label: text.columns.last,
			width: '7.5rem',
			isWide: true,
			cell: (app) => <Lately app={app} />
		},
		{
			label: text.columns.actions,
			width: '5rem',
			isActions: true,
			cell: (app) => {
				if (app.cleanup_requested_at) return null;
				const { url, socket, template } = addressOf(app);
				const page = `/apps/${app.id}/`;
				const { menu } = text;
				return (
					<RowMenu
						of={app.name}
						groups={[
							[
								{ icon: RocketLaunchIcon, label: menu.deploy, href: `${page}deployments/new/` },
								{ icon: TerminalWindowIcon, label: menu.logs, href: `${page}logs/` },
								{ icon: GearSixIcon, label: menu.settings, href: `${page}edit/` },
								Boolean(template || socket) && {
									icon: KeyIcon,
									label: menu.access,
									href: `${page}?access`
								},
								url !== undefined && {
									icon: LinkIcon,
									label: menu.copyAddress,
									onSelect: () => copy(url)
								}
							],
							[
								{
									icon: TrashIcon,
									label: common.delete,
									isDanger: true,
									onSelect: () => setAsked(app.id)
								}
							]
						]}
					/>
				);
			}
		}
	];

	return (
		<>
			<PageHeader
				title={text.title}
				description={
					apps ? (
						[
							common.applications(apps.length),
							failed > 0 && text.counts.failed(failed),
							jobs > 0 && text.counts.queued(jobs)
						]
							.filter(Boolean)
							.join(', ')
					) : (
						<i aria-hidden="true" className="mt-3 block h-2.5 w-56 rounded-md bg-selected" />
					)
				}
				action={<NewAppMenu />}
			/>
			<div className="relative flex flex-wrap items-center gap-3 border-b border-line px-(--gutter) py-5">
				<SearchField
					label={text.search}
					placeholder={text.searchHint}
					value={query}
					onChange={setQuery}
					className="max-w-sm flex-[1_1_14rem]"
				/>
				<Select
					id="apps-target"
					label={text.target}
					options={[['', text.allTargets], ...targets]}
					value={target}
					onChange={setTarget}
					className="w-44"
				/>
				<EdgeMark />
			</div>
			{!apps ? (
				<RowsLoader label={text.loading} />
			) : shown.length > 0 ? (
				<DataTable
					label={text.title}
					columns={columns}
					rows={shown}
					rowKey={({ id }) => id}
					instead={(app) =>
						app.id === asked && (
							<RemoveApp
								app={app}
								onCancel={() => setAsked('')}
								onDone={() => {
									setAsked('');
									note(text.page.gone.title);
								}}
							/>
						)
					}
				/>
			) : (
				<NoMatch
					onClear={() => {
						setQuery('');
						setTarget('');
					}}
				>
					{text.noMatch}
				</NoMatch>
			)}
		</>
	);
}

/** The last deployment of an environment, and what visitors get when it didn't work. */
function Latest({ name, app }: { name: Environment; app: App }) {
	const { apps: text, common } = useTexts();
	const { data: recent = [] } = useRecent(app);
	const deployment = app.latest_deployments[name];
	const label = (
		<span className="text-sm text-muted @min-[48rem]:hidden">{common.environments[name]} </span>
	);
	if (!deployment) {
		return (
			<span className="text-muted">
				{label}
				{text.row.nothing}
			</span>
		);
	}
	const outcome = deploymentOutcome(deployment.state);
	const live = outcome === 'succeeded' ? undefined : stateOf(recent, name).live;
	return (
		<span className="grid min-w-0 gap-px">
			<span className="flex min-w-0 items-center gap-2">
				{label}
				<Outcome outcome={outcome}>{text.row.is[outcome](deployment.deployment_number)}</Outcome>
			</span>
			<span className="truncate text-sm text-muted">
				{live ? (
					text.row.stillLive(live.deployment_number)
				) : (
					<DateTime value={deployment.requested_at} />
				)}
			</span>
		</span>
	);
}

/** Its last ones, asked for again only when one of its environments has something new. */
function useRecent(app: App) {
	const latest = ENVIRONMENTS.map((name) => app.latest_deployments[name]);
	return useQuery({
		queryKey: [
			'bars',
			app.id,
			...latest.map((one) => one && `${one.deployment_number}:${one.state.status}`)
		],
		queryFn: async () => {
			const path = `/apps/${app.id}/deployments?page=1&per_page=12`;
			return (await api<{ data: Deployment[] }>('GET', path)).data;
		},
		staleTime: Infinity,
		placeholderData: keepPreviousData
	});
}

function Lately({ app }: { app: App }) {
	const { data } = useRecent(app);
	return data && data.length > 0 ? <LastBars deployments={data} /> : null;
}

export function NoMatch({ children, onClear }: { children: string; onClear: () => void }) {
	const { clear } = useTexts().apps;
	return (
		<div
			role="status"
			className="relative flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-line px-(--gutter) py-6"
		>
			<p>{children}</p>
			<Button size="compact" onClick={onClear}>
				{clear}
			</Button>
			<EdgeMark />
		</div>
	);
}

export const RowsLoader = ({ label }: { label: string }) => (
	<div role="status" className="relative">
		<span className="sr-only">{label}</span>
		{[34, 26, 40, 30, 22].map((width) => (
			<div
				key={width}
				className="flex h-14 items-center gap-3.5 border-b border-line px-(--gutter)"
			>
				<RowIconGhost />
				<span className="grid flex-1 gap-2">
					<i className="h-2.5 rounded-md bg-selected" style={{ width: `${width}%` }} />
					<i className="h-2 rounded-md bg-selected" style={{ width: `${width * 0.7}%` }} />
				</span>
			</div>
		))}
		<EdgeMark />
	</div>
);
