import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { api } from './api';

export type Profile = { id: string; email: string; api_key: string; registered_at: string };

export type Device = {
	id: string;
	is_current: boolean;
	/** Empty when unknown. */
	browser: string;
	system: string;
	is_mobile: boolean;
	created_at: string;
	last_seen_at: string;
	/** When it is signed out, if it isn't used until then. */
	expires_at: string;
};

export type Environment = 'production' | 'staging';
export const ENVIRONMENTS: Environment[] = ['production', 'staging'];

type State = { status: number; error_code?: string; started_at?: string; finished_at?: string };

export type Deployment = {
	deployment_number: number;
	environment: Environment;
	state: State;
	requested_at: string;
};

export type App = {
	id: string;
	name: string;
	latest_deployments: Partial<Record<Environment, Deployment>>;
	production_target: { id: string };
	staging_target: { id: string };
};

export type Target = {
	id: string;
	name: string;
	/** Without one, the person routes the traffic. */
	url?: string;
	provider: {
		kind: 'docker';
		/** Without a host, it is the machine checkship runs on. The key is never sent back. */
		data: { host?: string; user?: string; port?: number; private_key?: string };
	};
	/** 0 is set up now, 1 failed, 2 ready. */
	state: { status: number; error_code?: string; last_ready_version?: string };
	cleanup_requested_at?: string;
};

export type Cloudflare = {
	connected: boolean;
	account_name?: string;
	tunnel_allowed: boolean;
	zones: string[];
	tunnel?: { name: string; status: string; connections: number };
	records: { hostname: string; type: string; content: string }[];
};

export type Registry = {
	id: string;
	name: string;
	url: string;
	credentials?: { username: string };
};

export type Job = {
	id: string;
	resource_id: string;
	group: string;
	message_name: string;
	/** JSON. */
	message_data: string;
	queued_at: string;
	not_before: string;
	error_code?: string;
	policy: number;
	/** It runs now. */
	retrieved: boolean;
};

/** Deployments of one day, or of the whole period. `other` ones were cancelled, or still run. */
type Count = { succeeded: number; failed: number; other: number };
export type Day = Count & { date: string };
export type Summary = {
	current: Count & {
		deployments: number;
		/** 0 to 1, of the finished ones. */
		success_rate: number | null;
		/** Seconds. */
		median_duration: number | null;
	};
	series: Day[];
};

const SIDEBAR_REFRESH = 10_000;
const REFRESH = 5_000;

export const useProfile = () =>
	useQuery({ queryKey: ['profile'], queryFn: () => api<Profile>('GET', '/profile') });

export const useDevices = () =>
	useQuery({ queryKey: ['devices'], queryFn: () => api<Device[]>('GET', '/sessions') });

export const useVersion = () =>
	useQuery({
		queryKey: ['version'],
		queryFn: () => api<{ version: string }>('GET', '/healthcheck'),
		staleTime: Infinity
	});

export const useApps = () =>
	useQuery({
		queryKey: ['apps'],
		queryFn: () => api<App[]>('GET', '/apps'),
		refetchInterval: SIDEBAR_REFRESH
	});

/** The last ones of an application, newest first. */
export const useLastDeployments = (app: string, environment?: Environment) =>
	useQuery({
		queryKey: ['apps', app, 'deployments', environment],
		queryFn: async () => {
			const only = environment ? `&environment=${environment}` : '';
			const path = `/apps/${app}/deployments?page=1&per_page=10${only}`;
			return (await api<{ data: Deployment[] }>('GET', path)).data;
		},
		refetchInterval: SIDEBAR_REFRESH
	});

const targets = {
	queryKey: ['targets'],
	queryFn: () => api<Target[]>('GET', '/targets')
};

export const useTargets = () => useQuery({ ...targets, refetchInterval: REFRESH });

export const TARGET_FAILED = 1;

export const useFailingTargets = () =>
	useQuery({
		...targets,
		refetchInterval: SIDEBAR_REFRESH,
		select: (all) => all.filter(({ state }) => state.status === TARGET_FAILED).length
	});

export const useCloudflare = (target: string, enabled: boolean) =>
	useQuery({
		queryKey: ['cloudflare', target],
		queryFn: () => api<Cloudflare>('GET', `/targets/${target}/cloudflare`),
		enabled
	});

/** The target that keeps the backups, when checkship runs their storage itself. */
export const useStorageTarget = () =>
	useQuery({
		queryKey: ['backup-storage'],
		queryFn: () => api<{ mode: string; target_id?: string }>('GET', '/backup-storage'),
		select: ({ mode, target_id }) => (mode === 'builtin' ? target_id : undefined)
	});

/** The deployments of the last 30 days, in the days of this time zone. */
const summary = (target?: string) => ({
	queryKey: ['summary', target],
	queryFn: () => {
		const only = target ? `&target=${target}` : '';
		const offset = -new Date().getTimezoneOffset();
		return api<Summary>('GET', `/dashboard/summary?range=30&tz=${offset}${only}`);
	},
	refetchInterval: 30_000
});

export const useSummary = (target?: string) => useQuery(summary(target));
export const useSummaries = (ids: string[]) => useQueries({ queries: ids.map(summary) });

export const useRegistries = () =>
	useQuery({
		queryKey: ['registries'],
		queryFn: () => api<Registry[]>('GET', '/registries')
	});

type JobsPage = { data: Job[]; total: number };

export const useQueuedJobs = () =>
	useQuery({
		queryKey: ['jobs', 'count'],
		queryFn: () => api<JobsPage>('GET', '/jobs?page=1'),
		refetchInterval: SIDEBAR_REFRESH,
		select: ({ total }) => total
	});

/** The queue, oldest first, 10 jobs at a time. */
export const useJobs = (isPaused: boolean) =>
	useInfiniteQuery({
		queryKey: ['jobs', 'list'],
		queryFn: async ({ pageParam, client }) => {
			const page = await api<JobsPage>('GET', `/jobs?page=${pageParam}`);
			// The sidebar asks less often, and must not say something else beside this page.
			client.setQueryData(['jobs', 'count'], page);
			return page;
		},
		initialPageParam: 1,
		getNextPageParam: ({ total }, pages) =>
			pages.flatMap(({ data }) => data).length < total ? pages.length + 1 : undefined,
		refetchInterval: REFRESH,
		enabled: !isPaused,
		select: ({ pages }) => ({
			// A job can move to another page between two answers.
			jobs: [...new Map(pages.flatMap(({ data }) => data).map((job) => [job.id, job])).values()],
			total: pages.at(-1)?.total ?? 0
		})
	});

/** How many jobs run or failed, for a queue that is too long to count here. */
export const useJobTotals = (enabled: boolean) =>
	useQuery({
		queryKey: ['jobs', 'totals'],
		queryFn: async () => {
			const total = async (status: string) =>
				(await api<JobsPage>('GET', `/jobs?page=1&status=${status}`)).total;
			const [running, failed] = await Promise.all([total('running'), total('failed')]);
			return { running, failed };
		},
		refetchInterval: REFRESH,
		enabled
	});

export type DeploymentOutcome = 'succeeded' | 'failed' | 'running' | 'waiting' | 'cancelled';

/** The statuses of the API: 0 pending, 1 running, 2 failed, 3 succeeded. */
export function deploymentOutcome(state?: State): DeploymentOutcome {
	// Stored as failed, but someone chose it.
	if (state?.error_code === 'deployment_cancelled') return 'cancelled';
	return (['waiting', 'running', 'failed', 'succeeded'] as const)[state?.status ?? 0] ?? 'waiting';
}

/** The applications opened last, which the pages in ../front remember. */
export function recentApps(apps: App[], most = 3): App[] {
	try {
		const ids: unknown = JSON.parse(localStorage.getItem('checkship:recent-apps') ?? '[]');
		if (!Array.isArray(ids)) return [];
		return ids.flatMap((id) => apps.find((app) => app.id === id) ?? []).slice(0, most);
	} catch {
		return [];
	}
}
