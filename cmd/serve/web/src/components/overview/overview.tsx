'use client';

import { PulseIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { NewAppMenu } from '@/components/apps/new-app-menu';
import { Alert } from '@/components/layout/detail';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/states/empty-state';
import { Button } from '@/components/ui/button';
import { Rich } from '@/components/ui/rich';
import { formatDuration } from '@/lib/dates';
import { newestOf, RANGES } from '@/lib/overview';
import {
	useActivity,
	useOverviewSummary,
	type Filters,
	type OverviewSummary
} from '@/lib/overview-queries';
import { useApps, useTargets, type App, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useLive } from '@/lib/use-live';
import { useNow } from '@/lib/use-now';
import { AppsTable } from './apps-table';
import { Attention } from './attention';
import { Breakdown } from './breakdown';
import { DayByDay } from './day-by-day';
import { Feed, Older } from './feed';
import { FilterBar, useFilters } from './filters';
import { FirstRun } from './first-run';
import { LiveBlock } from './live-block';
import { PeriodNumbers } from './numbers';
import { Block, Calm, Ghosts, LiveMark, NotLoaded, Strip, Trying, useAge } from './parts';

export function Overview() {
	const { overview: text, shell, common } = useTexts();
	const status = useLive();
	const isLive = status === 'live';
	const { filters, setFilters } = useFilters();
	const appsQuery = useApps();
	const targetsQuery = useTargets();
	const { data: apps } = appsQuery;
	const { data: targets } = targetsQuery;

	const missing = !apps ? appsQuery : targetsQuery;
	if (!(apps && targets) && missing.errorUpdateCount > 0) {
		return (
			<EmptyState
				scene="failed"
				title={text.failed}
				description={
					<>
						<span role="alert">{text.failedReason}</span>
						<br />
						<Trying query={missing} />
					</>
				}
			/>
		);
	}
	if (apps && targets && !newestOf(apps)) return <FirstRun apps={apps} targets={targets} />;

	return (
		<>
			{!(apps && targets) && (
				<p role="status" className="sr-only">
					{text.loading}
				</p>
			)}
			<PageHeader
				title={shell.overview}
				description={
					apps && targets ? (
						<span className="flex flex-wrap items-center gap-x-4 gap-y-1">
							<span>
								{common.applications(apps.length)}, {text.targets(targets.length)}
							</span>
							{!appsQuery.isError && <LiveMark status={status} query={appsQuery} />}
						</span>
					) : (
						<i aria-hidden="true" className="mt-3 block h-2.5 w-56 rounded-md bg-selected" />
					)
				}
				action={<NewAppMenu />}
			/>
			{apps && appsQuery.isError && <Stale query={appsQuery} />}
			<LiveBlock apps={apps} targets={targets} />
			<Attention apps={apps} targets={targets} />
			<div>
				<FilterBar filters={filters} onChange={setFilters} isForNumbers />
				<PeriodPart {...{ filters, setFilters, apps, isLive }} />
				<AppsTable filters={filters} apps={apps} isLive={isLive} />
			</div>
			<Activity environment={filters.environment} apps={apps} isLive={isLive} />
		</>
	);
}

/** The server stopped answering: what is on the page is from before. */
function Stale({ query }: { query: ReturnType<typeof useApps> }) {
	const { overview: text } = useTexts();
	const age = (useNow(true) - query.dataUpdatedAt) / 1000;
	return (
		<Alert>
			<p className="flex gap-2.5">
				<WarningIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
				<span>
					<Rich>{text.stale(formatDuration(age, true))}</Rich> <Trying query={query} />
				</span>
			</p>
		</Alert>
	);
}

type PeriodPartProps = {
	filters: Filters;
	setFilters: (change: Partial<Filters>) => void;
	apps?: App[];
	isLive: boolean;
};

/** Everything that the server sums up over the days. */
function PeriodPart({ filters, setFilters, apps, isLive }: PeriodPartProps) {
	const { overview: text } = useTexts();
	const query = useOverviewSummary(filters, isLive);
	const { data: summary } = query;
	if (!summary) {
		return query.errorUpdateCount > 0 ? (
			<Strip className="px-(--gutter) py-(--header-space)">
				<NotLoaded query={query}>{text.notLoaded}</NotLoaded>
			</Strip>
		) : (
			<PeriodLoader />
		);
	}
	if (summary.current.deployments === 0) {
		return <NothingHere summary={summary} apps={apps ?? []} onChange={setFilters} />;
	}
	return (
		<>
			<PeriodNumbers summary={summary} />
			<DayByDay summary={summary} />
			<Breakdown summary={summary} />
		</>
	);
}

const PeriodLoader = () => (
	<div aria-hidden="true">
		<Strip className="grid grid-cols-2 gap-6 px-(--gutter) py-5 @min-[40rem]:grid-cols-4">
			{[1, 2, 3, 4].map((cell) => (
				<div key={cell} className="grid gap-3">
					<i className="h-6 w-16 rounded-md bg-selected" />
					<i className="h-2.5 w-28 max-w-full rounded-md bg-subtle" />
				</div>
			))}
		</Strip>
		<Strip className="px-(--gutter) py-(--header-space)">
			<i className="block h-72 rounded-md bg-subtle" />
		</Strip>
	</div>
);

const DAY = 86_400_000;

type NothingHereProps = {
	summary: OverviewSummary;
	apps: App[];
	onChange: (change: Partial<Filters>) => void;
};

/** There was no deployment in these days, with the way to the last ones. */
function NothingHere({ summary, apps, onChange }: NothingHereProps) {
	const { overview, common } = useTexts();
	const text = overview.nothing;
	const age = useAge();
	const { days, environment, until } = summary;
	const latest = newestOf(apps, environment);
	const daysAgo = latest && (Date.parse(until) - Date.parse(latest.requested_at)) / DAY;
	const wider = RANGES.find(
		(range) => range > days && daysAgo !== undefined && daysAgo < range - 1
	);
	const name = apps.find(({ id }) => id === latest?.app_id)?.name;
	return (
		<Strip className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 px-(--gutter) py-(--header-space)">
			<Calm
				title={text.title(days, environment && common.environments[environment].toLowerCase())}
				note={
					latest && name
						? text.latest(name, latest.deployment_number, age(latest.requested_at))
						: text.never
				}
			/>
			<div className="flex flex-wrap gap-3">
				{wider && (
					<Button size="compact" onClick={() => onChange({ range: wider })}>
						{text.show(wider)}
					</Button>
				)}
				{environment && (
					<Button size="compact" onClick={() => onChange({ environment: '' })}>
						{overview.allEnvironments}
					</Button>
				)}
			</div>
		</Strip>
	);
}

type ActivityProps = { environment: Environment | ''; apps?: App[]; isLive: boolean };

const ACTIVITY_PER_PAGE = 8;

function Activity({ environment, apps, isLive }: ActivityProps) {
	const text = useTexts().overview.activity;
	const query = useActivity({ environment }, ACTIVITY_PER_PAGE, isLive);
	const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = query;
	return (
		<Strip>
			<Block icon={PulseIcon} title={text.title}>
				{data && apps ? (
					data.length > 0 ? (
						<>
							<Feed key={environment} deployments={data} apps={apps} />
							<Older
								count={data.length}
								hasMore={hasNextPage}
								isLoading={isFetchingNextPage}
								onMore={() => void fetchNextPage()}
							/>
						</>
					) : (
						<p className="text-muted">{text.none}</p>
					)
				) : query.errorUpdateCount > 0 ? (
					<NotLoaded query={query}>{text.notLoaded}</NotLoaded>
				) : (
					<Ghosts count={4} />
				)}
			</Block>
		</Strip>
	);
}
