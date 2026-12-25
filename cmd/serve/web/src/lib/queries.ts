import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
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

type State = {
	status: number;
	error_code?: string | null;
	started_at?: string | null;
	finished_at?: string | null;
};

/** What a deployment was made from. The data of an archive is its name, of raw its compose file. */
export type Source =
	| { discriminator: 'git'; data: { branch: string; hash: string } }
	| { discriminator: 'archive' | 'raw'; data: string };

type Person = { id: string; email: string };
/** Without a name, the target was deleted since. */
export type DeployedTo = {
	id: string;
	name?: string | null;
	url?: string | null;
	status?: number | null;
};

export type Deployment = {
	app_id: string;
	deployment_number: number;
	environment: Environment;
	target: DeployedTo;
	source: Source;
	state: State;
	requested_at: string;
	requested_by: Person;
};

export type AppTarget = { id: string; name: string; url?: string | null };

/** The latest one of each environment. The server sends null for what is not there. */
export type Latest<T> = Partial<Record<Environment, T | null>>;

export type App = {
	id: string;
	name: string;
	/** It is being deleted. */
	cleanup_requested_at?: string | null;
	created_at: string;
	created_by: Person;
	latest_deployments: Latest<Deployment>;
	production_target: AppTarget;
	staging_target: AppTarget;
};

export type Target = {
	id: string;
	name: string;
	/** Without one, the person routes the traffic. */
	url?: string | null;
	provider: {
		kind: 'docker';
		/** Without a host, it is the machine checkship runs on. The key is never sent back. */
		data: {
			host?: string | null;
			user?: string | null;
			port?: number | null;
			private_key?: string | null;
		};
	};
	/** 0 is set up now, 1 failed, 2 ready. */
	state: { status: number; error_code?: string | null; last_ready_version?: string | null };
	cleanup_requested_at?: string | null;
};

export type Cloudflare = {
	connected: boolean;
	account_name?: string;
	/** In every address of its dashboard, so not a secret. */
	account_id?: string;
	mode?: 'tunnel' | 'dns';
	tunnel_allowed: boolean;
	zones: string[];
	tunnel?: { name: string; status: string; connections: number };
	records: { hostname: string; type: string; content: string }[];
};

export type Registry = {
	id: string;
	name: string;
	url: string;
	credentials?: { username: string } | null;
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
export type Day = Count & {
	date: string;
	/** Seconds. */
	median_duration: number | null;
	max_duration: number | null;
};
export type Period = Count & {
	deployments: number;
	/** 0 to 1, of the finished ones. */
	success_rate: number | null;
	/** Seconds. */
	median_duration: number | null;
	max_duration: number | null;
	/** From a failure to the next success. */
	median_recovery: number | null;
	recoveries: number;
};
export type Summary = { current: Period; previous: Period; series: Day[] };

export const SIDEBAR_REFRESH = 10_000;
export const REFRESH = 5_000;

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
export const lastDeployments = (app: string, environment?: Environment, count = 10) => ({
	queryKey: ['apps', app, 'deployments', 'last', environment, count],
	queryFn: async () => {
		const only = environment ? `&environment=${environment}` : '';
		const path = `/apps/${app}/deployments?page=1&per_page=${count}${only}`;
		return (await api<{ data: Deployment[] }>('GET', path)).data;
	},
	refetchInterval: SIDEBAR_REFRESH
});

export const useLastDeployments = (app: string, environment?: Environment, count?: number) =>
	useQuery(lastDeployments(app, environment, count));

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

/** Where backups are kept: only on their target, in a storage checkship runs, or in one of yours. */
export type StorageMode = 'local' | 'builtin' | 'external';
export type BackupStorage = {
	/** Empty when they are only kept on the server of checkship. */
	id: string;
	mode: StorageMode;
	target_id?: string | null;
	/** Of a storage of yours. The secret is masked by the server. */
	endpoint: string;
	region: string;
	bucket: string;
	prefix: string;
	access_key: string;
	use_ssl: boolean;
	path_style: boolean;
	/** The copy on the server of checkship stays once the storage has it. */
	keep_local: boolean;
	status: 'ready' | 'configuring' | 'failed';
	error_code?: string | null;
	/** Why it doesn't work now, though it is set up. New backups wait meanwhile. */
	problem?: string | null;
	/** Used before. What is still there is on its way to the new place. */
	former: {
		id: string;
		mode: StorageMode;
		target_id?: string | null;
		copies: number;
		error_code?: string | null;
	}[];
	image: string;
	helper_image: string;
	/** Bytes. */
	max_upload_size: number;
};

export const useBackupStorage = () =>
	useQuery({
		queryKey: ['backup-storage'],
		queryFn: () => api<BackupStorage>('GET', '/backup-storage'),
		refetchInterval: ({ state: { data } }) =>
			data && (data.status === 'configuring' || data.former.length > 0) ? REFRESH : SIDEBAR_REFRESH
	});

/** The target that keeps the backups, when checkship runs their storage itself. */
export const useStorageTarget = () =>
	useQuery({
		queryKey: ['backup-storage'],
		queryFn: () => api<BackupStorage>('GET', '/backup-storage'),
		select: ({ mode, target_id }) => (mode === 'builtin' ? target_id : undefined)
	});

/** The deployments of the last 30 days, in the days of this time zone. */
const summary = (id?: string, of: 'target' | 'app' = 'target') => ({
	queryKey: ['summary', of, id],
	queryFn: () => {
		const only = id ? `&${of}=${id}` : '';
		const offset = -new Date().getTimezoneOffset();
		return api<Summary>('GET', `/dashboard/summary?range=30&tz=${offset}${only}`);
	},
	refetchInterval: 30_000
});

export const useSummary = (target?: string) => useQuery(summary(target));
export const useAppSummary = (app: string) => useQuery(summary(app, 'app'));
export const useSummaries = (ids: string[]) =>
	useQueries({ queries: ids.map((id) => summary(id)) });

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

const RECENT = 'checkship:recent-apps';

const recentListeners = new Set<() => void>();

function onRecentChange(listener: () => void) {
	recentListeners.add(listener);
	// Another tab opened one.
	window.addEventListener('storage', listener);
	return () => {
		recentListeners.delete(listener);
		window.removeEventListener('storage', listener);
	};
}

function savedRecent() {
	try {
		return localStorage.getItem(RECENT) ?? '[]';
	} catch {
		return '[]';
	}
}

function toIds(saved: string): unknown[] {
	try {
		const ids: unknown = JSON.parse(saved);
		return Array.isArray(ids) ? ids : [];
	} catch {
		return [];
	}
}

/** The applications opened last. */
export function useRecentApps(apps: App[], most = 3): App[] {
	const saved = useSyncExternalStore(onRecentChange, savedRecent, () => '[]');
	return toIds(saved)
		.flatMap((id) => apps.find((app) => app.id === id) ?? [])
		.slice(0, most);
}

export function rememberApp(id: string) {
	try {
		const ids = [id, ...toIds(savedRecent()).filter((other) => other !== id)].slice(0, 5);
		localStorage.setItem(RECENT, JSON.stringify(ids));
		for (const listener of recentListeners) listener();
	} catch {
		// Without storage the sidebar only shows no recent ones.
	}
}
