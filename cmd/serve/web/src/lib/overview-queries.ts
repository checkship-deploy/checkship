import { keepPreviousData, useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { apiText, api, ApiError } from './api';
import { readLines } from './deployment-logs';
import { lastFinished, type Range } from './overview';
import {
	SIDEBAR_REFRESH,
	deploymentOutcome,
	lastDeployments,
	useJobTotals,
	useQueuedJobs,
	type App,
	type Deployment,
	type Environment,
	type Summary
} from './queries';

export type Filters = { range: Range; environment: Environment | '' };

export type OverviewSummary = Summary & {
	/** Those of the answer: the ones that were asked for can still be on their way. */
	days: Range;
	environment: Environment | '';
	from: string;
	until: string;
	by_environment: {
		environment: Environment;
		deployments: number;
		succeeded: number;
		failed: number;
	}[];
	/** The five most frequent ones. */
	errors: { code: string; count: number }[];
};

export type AppStat = {
	id: string;
	name: string;
	deployments: number;
	succeeded: number;
	failed: number;
	/** 0 to 1, of the finished ones. */
	success_rate: number | null;
};
export type AppsSort = 'deploys' | 'failures' | 'recent';

/** How soon something is asked for again when it did not come. */
export const RETRY = SIDEBAR_REFRESH;
const LIVE_REFRESH = 30_000;

/** The server says when something changes. Without that, or after a problem, ask more often. */
const refreshing = (isLive: boolean) => ({
	refetchInterval: ({ state }: { state: { status: string } }) =>
		isLive && state.status !== 'error' ? LIVE_REFRESH : RETRY
});

function toQuery({ range, environment }: Filters, more: Record<string, string> = {}) {
	const offset = -new Date().getTimezoneOffset();
	const query = new URLSearchParams({ range: String(range), tz: String(offset), ...more });
	if (environment) query.set('environment', environment);
	return query;
}

export const useOverviewSummary = (filters: Filters, isLive: boolean) =>
	useQuery({
		queryKey: ['dashboard', 'summary', filters],
		queryFn: async (): Promise<OverviewSummary> => ({
			...(await api<OverviewSummary>('GET', `/dashboard/summary?${toQuery(filters)}`)),
			environment: filters.environment
		}),
		// The old numbers stay until the new ones are here.
		placeholderData: keepPreviousData,
		...refreshing(isLive)
	});

export const APPS_PER_PAGE = 6;

export const useAppStats = (filters: Filters, sort: AppsSort, page: number, isLive: boolean) =>
	useQuery({
		queryKey: ['dashboard', 'apps', filters, sort, page],
		queryFn: () => {
			const more = { sort, page: String(page), per_page: String(APPS_PER_PAGE) };
			const path = `/dashboard/apps?${toQuery(filters, more)}`;
			return api<{ data: AppStat[]; total: number }>('GET', path);
		},
		placeholderData: keepPreviousData,
		...refreshing(isLive)
	});

type ActivityPage = { data: Deployment[]; next_cursor: string | null };

/** Deployments of every application, newest first. With a period, only the failed ones of it. */
export const useActivity = (
	{ environment, range }: { environment: Environment | ''; range?: Range },
	limit: number,
	isLive: boolean
) =>
	useInfiniteQuery({
		queryKey: ['dashboard', 'activity', environment, range, limit],
		queryFn: ({ pageParam }) => {
			const more: Record<string, string> = { limit: String(limit) };
			if (pageParam) more.cursor = pageParam;
			// 2 is the status of the failed ones.
			if (range) more.status = '2';
			const query = toQuery({ range: range ?? 30, environment }, more);
			if (!range) query.delete('range');
			return api<ActivityPage>('GET', `/dashboard/activity?${query}`);
		},
		initialPageParam: '',
		getNextPageParam: ({ next_cursor }) => next_cursor ?? undefined,
		select: ({ pages }) => pages.flatMap(({ data }) => data),
		...refreshing(isLive)
	});

/** As many as the applications show, and enough to know how long they usually take. */
export const LAST = 20;

/** The last deployments of a few applications, in the same order. */
export const useLastOf = (apps: string[], environment?: Environment) =>
	useQueries({
		queries: apps.map((app) => lastDeployments(app, environment, LAST)),
		combine: (answers) => answers.map(({ data = [] }) => data)
	});

/** The most that the server sends at once. */
const FAR = 50;

/** The last deployments of each application and environment that these belong to. */
export function useHistories(deployments: Deployment[]): Map<string, Deployment[]> {
	const places = new Map(
		deployments.map((one) => [settledKey(one.app_id, one.environment), one] as const)
	);
	const found = useQueries({
		queries: [...places.values()].map(({ app_id, environment }) => ({
			...lastDeployments(app_id, environment, FAR),
			refetchInterval: LIVE_REFRESH
		})),
		combine: (answers) => answers.map(({ data }) => data)
	});
	return new Map(
		[...places.keys()].flatMap((key, index) => {
			const last = found[index];
			return last ? [[key, last] as const] : [];
		})
	);
}

export const settledKey = (app: string, environment: Environment) => `${app}:${environment}`;

/**
 * The last deployment of each environment that came to an end, by application. The very last one
 * says it, unless it still runs or was cancelled.
 */
export function useSettled(apps: App[], environments: Environment[]): Map<string, Deployment> {
	const latest = apps.flatMap(({ id, latest_deployments }) =>
		environments.flatMap((environment) => {
			const one = latest_deployments[environment];
			return one ? [{ id, environment, one }] : [];
		})
	);
	const isSettled = ({ one }: { one: Deployment }) =>
		['succeeded', 'failed'].includes(deploymentOutcome(one.state));
	const open = latest.filter((entry) => !isSettled(entry));
	const found = useQueries({
		queries: open.map(({ id, environment }) => lastDeployments(id, environment)),
		combine: (answers) => answers.map(({ data = [] }) => data)
	});
	return new Map([
		...latest
			.filter(isSettled)
			.map(({ id, environment, one }) => [settledKey(id, environment), one] as const),
		...open.flatMap(({ id, environment }, index) => {
			const last = lastFinished(found[index] ?? [], environment);
			return last ? [[settledKey(id, environment), last] as const] : [];
		})
	]);
}

/** The end of a log is enough for its last lines. */
const TAIL_BYTES = 4096;

/** The last lines of a log, the newest at the end. It is asked for again while it grows. */
export const useLogEnd = ({ app_id, deployment_number, state }: Deployment, count: number) =>
	useQuery({
		queryKey: ['log-end', app_id, deployment_number, count, state.status],
		queryFn: async () => {
			try {
				const path = `/apps/${app_id}/deployments/${deployment_number}/logs`;
				const log = await apiText(path, TAIL_BYTES);
				const lines = readLines(log).map(({ text }) => text.trim());
				// The first one can be the end of a longer line.
				return lines
					.slice(log.length < TAIL_BYTES ? 0 : 1)
					.filter(Boolean)
					.slice(-count);
			} catch (error) {
				// The rest still says how it goes.
				if (error instanceof ApiError) return [];
				throw error;
			}
		},
		// The lines stay while the last ones are asked for.
		placeholderData: (before, query) =>
			query?.queryKey[1] === app_id && query.queryKey[2] === deployment_number ? before : undefined,
		refetchInterval: state.finished_at ? false : 2_000,
		enabled: state.started_at !== null
	});

export function useQueueNumbers() {
	const { data: all } = useQueuedJobs();
	const { data: totals } = useJobTotals(true);
	if (all === undefined || !totals) return undefined;
	const { running, failed } = totals;
	// Asked for one after the other: a job can end in between.
	return { running, failed, waiting: Math.max(0, all - running - failed) };
}
