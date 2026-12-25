'use client';

import {
	CaretLeftIcon,
	CaretRightIcon,
	RocketLaunchIcon,
	ShippingContainerIcon,
	TerminalWindowIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useState } from 'react';
import { addressOf, RowsLoader } from '@/components/apps/app-list';
import { AppMark } from '@/components/apps/mark';
import { Outcome } from '@/components/apps/outcome';
import { usePercent } from '@/components/targets/facts';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { DataTable, TwoLines, type Column } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { RowMenu } from '@/components/ui/menu';
import { RowIcon } from '@/components/ui/row-icon';
import { Select } from '@/components/ui/select-field';
import { bareUrl } from '@/lib/app-state';
import { newestOf } from '@/lib/overview';
import {
	APPS_PER_PAGE,
	LAST,
	useAppStats,
	useLastOf,
	type AppsSort,
	type AppStat,
	type Filters
} from '@/lib/overview-queries';
import { deploymentOutcome, type App, type Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { LastStrip } from './last-strip';
import { Changing, NotLoaded, Strip } from './parts';

type AppsTableProps = { filters: Filters; apps?: App[]; isLive: boolean };

/** How the deployments of each application went. */
export function AppsTable({ filters, apps, isLive }: AppsTableProps) {
	const { overview, apps: words, common } = useTexts();
	const text = overview.apps;
	const [sort, setSort] = useState<AppsSort>('deploys');
	const [page, setPage] = useState(1);
	// Other filters start on the first page.
	const shownFor = `${filters.range}${filters.environment}`;
	const [lastShownFor, setLastShownFor] = useState(shownFor);
	if (shownFor !== lastShownFor) {
		setLastShownFor(shownFor);
		setPage(1);
	}
	const query = useAppStats(filters, sort, page, isLive);
	const { data, isPlaceholderData } = query;
	const pages = Math.max(1, Math.ceil((data?.total ?? 0) / APPS_PER_PAGE));
	// The last application of the last page is gone.
	if (data && !isPlaceholderData && page > pages) setPage(pages);

	const sortBy = (next: AppsSort) => {
		setSort(next);
		setPage(1);
	};
	const sorts = Object.entries(text.sorts) as [AppsSort, string][];
	const rows = data?.data ?? [];
	const last = useLastOf(
		rows.map(({ id }) => id),
		filters.environment || undefined
	);
	const columns = useColumns({
		filters,
		apps,
		sort,
		sortBy,
		lastOf: (id) => last[rows.findIndex((row) => row.id === id)] ?? []
	});
	const from = (page - 1) * APPS_PER_PAGE + 1;

	return (
		<section aria-label={words.title}>
			<div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 px-(--gutter) pt-6 pb-4">
				<h2 className="flex items-center gap-2.5 text-lg font-semibold">
					<ShippingContainerIcon
						size={20}
						weight="duotone"
						aria-hidden="true"
						className="text-muted"
					/>
					{words.title}
				</h2>
				<Select
					id="overview-sort"
					label={text.sort}
					options={sorts}
					value={sort}
					onChange={sortBy}
					isCompact
					className="w-52 @min-[48rem]:hidden"
				/>
				<ButtonLink size="compact" href="/apps/" className="@max-[48rem]:hidden">
					{words.all}
				</ButtonLink>
			</div>
			{data && apps ? (
				<DataTable
					label={words.title}
					columns={columns}
					rows={rows}
					rowKey={({ id }) => id}
					hasTopLine
				/>
			) : query.errorUpdateCount > 0 ? (
				<Strip className="px-(--gutter) pb-6">
					<NotLoaded query={query}>{text.notLoaded}</NotLoaded>
				</Strip>
			) : (
				<div className="border-t border-line">
					<RowsLoader label={words.loading} />
				</div>
			)}
			{data && data.total > APPS_PER_PAGE && (
				<Strip className="flex flex-wrap items-center justify-between gap-3 px-(--gutter) py-3">
					<p role="status" className="text-sm text-muted tabular-nums">
						{text.pages(from, Math.min(from + APPS_PER_PAGE - 1, data.total), data.total)}
					</p>
					<div className="flex gap-3">
						<Button
							size="compact"
							icon={<CaretLeftIcon size={14} aria-hidden="true" />}
							isDisabled={page === 1}
							onClick={() => setPage(page - 1)}
						>
							{text.previous}
						</Button>
						<Button size="compact" isDisabled={page >= pages} onClick={() => setPage(page + 1)}>
							{common.next}
							<CaretRightIcon size={14} aria-hidden="true" />
						</Button>
					</div>
				</Strip>
			)}
		</section>
	);
}

type ColumnsOf = {
	filters: Filters;
	apps?: App[];
	sort: AppsSort;
	sortBy: (sort: AppsSort) => void;
	/** Its last deployments, the newest first. */
	lastOf: (app: string) => Deployment[];
};

function useColumns({ filters, apps, sort, sortBy, lastOf }: ColumnsOf): Column<AppStat>[] {
	const { overview, apps: words, deployments } = useTexts();
	const text = overview.apps;
	const percent = usePercent();
	const appOf = (id: string) => apps?.find((app) => app.id === id);
	const by = (name: AppsSort) => ({ isOn: sort === name, onSort: () => sortBy(name) });
	const number = (count: number) =>
		count > 0 ? (
			<span className="tabular-nums">
				<Changing>{count}</Changing>
			</span>
		) : (
			<span className="text-muted">0</span>
		);
	const addressNote = (app: App) => {
		if (!newestOf([app])) return text.never;
		const { url, socket, template } = addressOf(app);
		const address = url ?? socket?.outside ?? socket?.inside;
		return address
			? bareUrl(address)
			: template?.noWebPage
				? words.row.noPage
				: words.row.noAddress;
	};

	return [
		{
			label: words.columns.name,
			cell: ({ id, name }) => {
				const app = appOf(id);
				return (
					<span className="flex items-center gap-3.5">
						<RowIcon>{app && <AppMark app={app} />}</RowIcon>
						<TwoLines note={app && addressNote(app)}>
							<Link
								href={`/apps/${id}/`}
								className="font-medium underline-offset-4 hover:underline"
							>
								{name}
							</Link>
						</TwoLines>
					</span>
				);
			}
		},
		{
			label: text.lastOnes(LAST),
			width: '10.5rem',
			cell: ({ id }) => <LastStrip deployments={lastOf(id)} />
		},
		{
			label: text.deployments,
			width: '8rem',
			isTableOnly: true,
			sort: by('deploys'),
			cell: ({ deployments }) => number(deployments)
		},
		{
			label: text.worked,
			width: '5.5rem',
			cell: (row) =>
				row.deployments > 0 ? (
					<>
						<span className="text-sm text-muted @min-[48rem]:hidden">
							{text.short(row.deployments, row.failed)}
							{row.success_rate !== null && `, ${text.rate(percent(row.success_rate))}`}
						</span>
						<span className="tabular-nums @max-[48rem]:hidden">{percent(row.success_rate)}</span>
					</>
				) : (
					<span className="text-muted">
						<span className="@min-[48rem]:hidden">{text.none}</span>
						<span aria-hidden="true" className="@max-[48rem]:hidden">
							–
						</span>
					</span>
				)
		},
		{
			label: text.failed,
			width: '5.5rem',
			isTableOnly: true,
			sort: by('failures'),
			cell: ({ failed }) => number(failed)
		},
		{
			label: text.latest,
			width: '9rem',
			sort: by('recent'),
			cell: ({ id }) => {
				const app = appOf(id);
				const latest = app && newestOf([app], filters.environment);
				return latest ? (
					<span className="flex min-w-0 flex-wrap items-center gap-x-2 @min-[48rem]:grid @min-[48rem]:gap-px">
						<Outcome outcome={deploymentOutcome(latest.state)} />
						<span className="truncate text-sm text-muted">
							<DateTime value={latest.requested_at} />
						</span>
					</span>
				) : (
					<span className="text-muted">{app && deployments.none}</span>
				);
			}
		},
		{
			label: words.columns.actions,
			width: '5rem',
			isActions: true,
			cell: ({ id, name }) => (
				<RowMenu
					of={name}
					groups={[
						[
							{ icon: ShippingContainerIcon, label: text.open, href: `/apps/${id}/` },
							{
								icon: RocketLaunchIcon,
								label: words.menu.deploy,
								href: `/apps/${id}/deployments/new/`
							},
							{ icon: TerminalWindowIcon, label: words.menu.logs, href: `/apps/${id}/logs/` }
						]
					]}
				/>
			)
		}
	];
}
