'use client';

import { CheckCircleIcon, ListChecksIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import { useEffect } from 'react';
import { Crumbs } from '@/components/layout/crumbs';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/states/empty-state';
import { ButtonLink } from '@/components/ui/button-link';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { repairOf } from '@/lib/overview';
import {
	settledKey,
	useActivity,
	useHistories,
	useOverviewSummary,
	useSettled
} from '@/lib/overview-queries';
import { deploymentOutcome, ENVIRONMENTS, useApps, type Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { dayKey } from '@/lib/timeline';
import { useLive } from '@/lib/use-live';
import { Feed, Older } from './feed';
import { FilterBar, toSearch, useFilters } from './filters';
import { Calm, Ghosts, LiveMark, Strip, Trying } from './parts';

/** The way back keeps the filters. */
export function FailuresCrumb() {
	const { overview, shell } = useTexts();
	const { filters } = useFilters();
	return (
		<Crumbs href={`/${toSearch(filters)}`} list={shell.overview} here={overview.failures.title} />
	);
}

const PER_PAGE = 10;
/** The most the server sends at once: a day that was asked for can be far down. */
const PER_PAGE_FOR_A_DAY = 50;

/** Every failure of the period, and whether it works again. */
export function Failures() {
	const { overview, apps: words } = useTexts();
	const text = overview.failures;
	const status = useLive();
	const isLive = status === 'live';
	const { filters, setFilters, day } = useFilters();
	const { environment } = filters;

	const appsQuery = useApps();
	const { data: summary } = useOverviewSummary(filters, isLive);
	const query = useActivity(filters, day ? PER_PAGE_FOR_A_DAY : PER_PAGE, isLive);
	const { data, hasNextPage, isFetchingNextPage, fetchNextPage, isError } = query;
	const apps = appsQuery.data;
	const settled = useSettled(apps ?? [], environment ? [environment] : ENVIRONMENTS);

	const histories = useHistories(data ?? []);

	const last = data?.at(-1);
	const isFar = Boolean(day && last && hasNextPage && dayKey(last.requested_at) > day);
	useEffect(() => {
		if (isFar && !isFetchingNextPage && !isError) void fetchNextPage();
	}, [isFar, isFetchingNextPage, isError, fetchNextPage]);

	const missing = !data ? query : appsQuery;
	if (!(data && apps) && missing.errorUpdateCount > 0) {
		return (
			<EmptyState
				scene="failed"
				title={text.failed}
				description={
					<>
						<span role="alert">{overview.failedReason}</span>
						<br />
						<Trying query={missing} />
					</>
				}
			/>
		);
	}

	const from = summary && Date.parse(summary.from);
	const broken = [...settled.values()].filter(
		({ state, requested_at }) =>
			deploymentOutcome(state) === 'failed' && Date.parse(requested_at) >= (from ?? 0)
	).length;
	const failed = summary?.current.failed;

	const state = (deployment: Deployment) => {
		const last = histories.get(settledKey(deployment.app_id, deployment.environment));
		if (!last) return words.states.failed;
		const { worked, isFirst, next } = repairOf(deployment, last);
		if (worked) {
			return (
				<State icon="works">
					{isFirst ? text.worksSince(worked.deployment_number) : text.works}
				</State>
			);
		}
		return next ? (
			<State icon="busy">{text.onItsWay(next.deployment_number)}</State>
		) : (
			<State icon="broken">{text.isBroken}</State>
		);
	};

	return (
		<>
			<PageHeader
				title={text.title}
				description={
					failed !== undefined && apps ? (
						<span className="flex flex-wrap items-center gap-x-4 gap-y-1">
							<span>
								{failed > 0
									? `${text.count(failed)}, ${broken > 0 ? text.broken(broken) : text.allWork}`
									: text.none}
							</span>
							<LiveMark status={status} query={query} />
						</span>
					) : (
						<i aria-hidden="true" className="mt-3 block h-2.5 w-56 rounded-md bg-selected" />
					)
				}
				action={
					<ButtonLink
						href="/jobs/"
						icon={<ListChecksIcon size={16} aria-hidden="true" />}
						className="max-md:w-full"
					>
						{overview.attention.seeJobs}
					</ButtonLink>
				}
			/>
			<FilterBar filters={filters} onChange={setFilters} />
			<Strip className="px-(--gutter) py-(--header-space)">
				{!data || !apps ? (
					<>
						<p role="status" className="sr-only">
							{text.loading}
						</p>
						<Ghosts count={6} />
					</>
				) : data.length > 0 ? (
					<>
						<Feed
							key={`${filters.range}${environment}`}
							deployments={data}
							apps={apps}
							day={day}
							state={state}
						/>
						<Older
							count={data.length}
							hasMore={hasNextPage}
							isLoading={isFetchingNextPage}
							onMore={() => void fetchNextPage()}
						/>
					</>
				) : (
					<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
						<Calm isGood title={text.none} note={text.noneIn(filters.range)} />
						<ButtonLink size="compact" href={`/${toSearch(filters)}`}>
							{text.back}
						</ButtonLink>
					</div>
				)}
			</Strip>
		</>
	);
}

const ICONS = {
	busy: (
		<span aria-busy="true" className="shrink-0">
			<DotMatrixLoader />
		</span>
	),
	works: <CheckCircleIcon size={16} aria-hidden="true" className="shrink-0 text-success" />,
	broken: <WarningIcon size={16} aria-hidden="true" className="shrink-0 text-warning" />
};

const State = ({ icon, children }: { icon: keyof typeof ICONS; children: string }) => (
	<span className="inline-flex max-w-full items-center gap-2">
		{ICONS[icon]}
		<span className="truncate">{children}</span>
	</span>
);
