import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ApiError, api, apiText } from './api';
import { isSettled } from './hostname';
import {
	REFRESH,
	SIDEBAR_REFRESH,
	deploymentOutcome,
	type App,
	type AppTarget,
	type Deployment,
	type Environment,
	type Latest
} from './queries';

type Entrypoint = {
	name: string;
	router: string;
	port: number;
	/** checkship opens a port of the target for it. */
	is_custom: boolean;
	url?: string | null;
	published_port?: number | null;
};

export type Service = {
	name: string;
	image: string;
	entrypoints: Entrypoint[];
	/** Its own domains when it was deployed. */
	domains?: string[];
	/** Where it answers over http: its own domains first, then the default address. */
	urls?: string[];
};

export type DeploymentDetail = Deployment & {
	state: Deployment['state'] & { services?: Service[] | null };
};

export type VariablesByService = Record<string, Record<string, string>>;
export type DomainsByService = Record<string, string[]>;

export type EnvironmentConfig = {
	target: AppTarget;
	vars?: VariablesByService | null;
	domains?: DomainsByService | null;
};

export type AppDetail = Pick<App, 'id' | 'name' | 'cleanup_requested_at'> &
	Pick<App, 'created_at' | 'created_by'> &
	Record<Environment, EnvironmentConfig> & {
		latest_deployments: Latest<DeploymentDetail>;
		/** The token is masked by the server. */
		version_control?: { url: string; token?: string | null } | null;
	};

/** What is sent for one environment. Domains left out are kept, and `{}` removes them. */
export type SentEnvironment = {
	target: string;
	vars?: VariablesByService;
	domains?: DomainsByService;
};

export type NewApp = Record<Environment, SentEnvironment> & {
	name: string;
	version_control?: { url: string; token?: string };
};

/** Whatever is left out is kept. */
export type AppChange = Partial<Record<Environment, SentEnvironment>> & {
	version_control?: null | { url: string; token?: string | null };
	move_volumes?: boolean;
};

export type DomainStatus = {
	/** Empty when the name isn't saved. */
	service: string;
	hostname: string;
	unicode: string;
	dns:
		| 'points_here'
		| 'behind_cloudflare'
		| 'points_partly'
		| 'points_elsewhere'
		| 'no_record'
		| 'unknown';
	addresses: string[];
	/** For how many seconds some visitors may still get an older answer. */
	propagating?: number;
	caa: 'caa_ok' | 'caa_blocks' | 'caa_unknown';
	caa_issuers?: string[];
	/** The only ways Let's Encrypt may prove the name, when the one of checkship isn't among them. */
	caa_methods?: string[];
	/** Only one account at Let's Encrypt may ask, maybe not the one of checkship. */
	caa_account?: boolean;
	/** Port 80 of the target, where Let's Encrypt asks. */
	http_port?: 'open' | 'closed';
	/** Behind Cloudflare: whether Cloudflare reaches the target. */
	edge?: 'ok' | 'unreachable' | 'unknown';
	/** Cloudflare answers for its zone, so checkship can set it up there. */
	cloudflare_dns?: boolean;
	certificate?: 'certificate_ok' | 'certificate_expiring' | 'default_certificate' | 'unreachable';
	issuer?: string;
	expires_at?: string;
};

export type DomainsCheck = {
	https: boolean;
	/** The default address of the environment, and where it leads. */
	expected: { host: string; addresses: string[] };
	domains: DomainStatus[];
};

export type BackupTrigger =
	'manual' | 'upload' | 'before_delete' | 'before_target_change' | 'before_restore';

/** A mount of the application that a backup leaves out. */
export type SkippedMount = {
	service: string;
	kind: 'bind' | 'anonymous' | 'external';
	source?: string;
	target: string;
};

type BackupStatus = 'pending' | 'running' | 'succeeded' | 'failed';
type BackupApp = { id: string; name: string; deleted: boolean };

export type Backup = {
	id: string;
	app: BackupApp;
	environment: Environment;
	target: { id: string; name?: string | null };
	trigger: BackupTrigger;
	status: BackupStatus;
	stop_containers: boolean;
	volumes: string[];
	result?: {
		size: number;
		sha256: string;
		volumes: { key: string; size: number; files: number }[];
		skipped?: SkippedMount[];
	} | null;
	/** It is on the server of checkship, on the storage, or on both. */
	local: boolean;
	stored: boolean;
	/** The storage that has it. */
	storage_id: string;
	store_error?: string | null;
	/** Where it is while it runs. */
	step?: 'copying' | 'storing' | null;
	/** Services that did not start again after the copy. */
	not_running: string[];
	error_code?: string | null;
	requested_at: string;
	requested_by: { id: string; email: string };
	started_at?: string | null;
	finished_at?: string | null;
};

export type RestoreStep =
	'checking' | 'saving' | 'stopping' | 'replacing' | 'putting_back' | 'starting';

export type Restore = {
	id: string;
	app: BackupApp;
	environment: Environment;
	status: BackupStatus;
	volumes: string[];
	restored: string[];
	/** What was there is backed up before it is replaced, in this backup. */
	snapshot_first: boolean;
	snapshot_id?: string | null;
	/** Where it is while it runs, or where it stopped. */
	step?: RestoreStep | null;
	/** After a failure that touched the volumes: they are as before, or the application stays stopped. */
	outcome?: 'put_back' | 'stopped' | null;
	not_running: string[];
	error_code?: string | null;
	requested_at: string;
	requested_by: { id: string; email: string };
	started_at?: string | null;
	finished_at?: string | null;
};

export type BackupDetail = Backup & { restores: Restore[] };

export type Volume = { key: string; docker_name: string; driver: string; services: string[] };
export type Volumes = { target: string; volumes: Volume[]; skipped: SkippedMount[] };

/** How often a deployment that runs is asked for. */
const RUNNING_REFRESH = 2_500;
/** A DNS record is changed by hand elsewhere, so there is no hurry. */
const DOMAINS_REFRESH = 15_000;

export const isUnfinished = ({ state }: Deployment) =>
	['running', 'waiting'].includes(deploymentOutcome(state));

export const isBackupBusy = ({ status }: { status: BackupStatus }) =>
	status === 'pending' || status === 'running';

export const useApp = (id: string) =>
	useQuery({
		queryKey: ['apps', id],
		queryFn: () => api<AppDetail>('GET', `/apps/${id}`),
		refetchInterval: REFRESH
	});

export type DeploymentFilters = {
	environment: Environment | '';
	/** A status of the API, as text. */
	status: string;
	/** A number, or a part of a branch or of a commit. */
	search: string;
};

type DeploymentsPage = { data: Deployment[]; total: number };

/** The deployments of an application, newest first, 20 at a time. */
export const useDeployments = (app: string, filters: DeploymentFilters) =>
	useInfiniteQuery({
		queryKey: ['apps', app, 'deployments', 'list', filters],
		queryFn: ({ pageParam }) => {
			const query = new URLSearchParams({ page: String(pageParam), per_page: '20' });
			for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
			return api<DeploymentsPage>('GET', `/apps/${app}/deployments?${query}`);
		},
		initialPageParam: 1,
		getNextPageParam: ({ total }, pages) =>
			pages.flatMap(({ data }) => data).length < total ? pages.length + 1 : undefined,
		refetchInterval: REFRESH,
		// The rows stay while other filters load.
		placeholderData: (before) => before,
		select: ({ pages }) => ({
			// A new one moves the others to the next page.
			deployments: [
				...new Map(
					pages.flatMap(({ data }) => data).map((one) => [one.deployment_number, one])
				).values()
			],
			total: pages.at(-1)?.total ?? 0
		})
	});

export const useDeploymentCount = (app: string) =>
	useQuery({
		queryKey: ['apps', app, 'deployments', 'count'],
		queryFn: () => api<DeploymentsPage>('GET', `/apps/${app}/deployments?page=1&per_page=1`),
		refetchInterval: REFRESH,
		select: ({ total }) => total
	});

export const useDeployment = (app: string, number: number, enabled = true) =>
	useQuery({
		enabled,
		queryKey: ['apps', app, 'deployments', number],
		queryFn: () => api<DeploymentDetail>('GET', `/apps/${app}/deployments/${number}`),
		refetchInterval: ({ state: { data } }) =>
			data && !isUnfinished(data) ? false : RUNNING_REFRESH
	});

/** The whole log, for a deployment that is over or that can't be followed live. */
export const useDeploymentText = (
	app: string,
	number: number,
	{ enabled, isRunning }: { enabled: boolean; isRunning: boolean }
) =>
	useQuery({
		queryKey: ['apps', app, 'deployments', number, 'log', isRunning],
		queryFn: () => apiText(`/apps/${app}/deployments/${number}/logs`),
		refetchInterval: isRunning ? RUNNING_REFRESH : false,
		staleTime: isRunning ? 0 : Infinity,
		enabled
	});

/** Docker on the target answers this, so it is not asked for again with everything else. */
export const volumesOf = (app: string, environment: Environment) => ({
	queryKey: ['volumes', app, environment],
	queryFn: () => api<Volumes>('GET', `/apps/${app}/volumes?environment=${environment}`)
});

export const useVolumes = (app: string, environment: Environment, enabled = true) =>
	useQuery({ ...volumesOf(app, environment), enabled });

/**
 * Checks these names, saved or not. Live, it asks again until each of them works, but not while the
 * page is hidden.
 */
export const useDomainsCheck = (
	app: string,
	environment: Environment,
	names: string[],
	isLive = false
) => {
	const asked = [...names].sort();
	const query = new URLSearchParams([
		['environment', environment],
		...asked.map((name) => ['hostname', name])
	]);
	return useQuery({
		// Not under 'apps': what waits for those to be fresh must not wait for DNS.
		queryKey: ['domains', app, environment, asked],
		// Names added one after the other: only the last check counts.
		queryFn: ({ signal }) =>
			api<DomainsCheck>('GET', `/apps/${app}/domains/check?${query}`, undefined, signal),
		// The server takes a few checks at a time.
		retry: (count, error) =>
			count < (error instanceof ApiError && error.code === 'too_many_streams' ? 8 : 1),
		retryDelay: 1_000,
		staleTime: DOMAINS_REFRESH,
		enabled: names.length > 0,
		// What is known of the other names stays while a new one is checked.
		placeholderData: keepPreviousData,
		refetchInterval: ({ state: { data } }) =>
			isLive && !(data && isSettled(data)) ? DOMAINS_REFRESH : false
	});
};

export const useBackups = (app: string) =>
	useQuery({
		queryKey: ['apps', app, 'backups'],
		queryFn: () => api<Backup[]>('GET', `/apps/${app}/backups`),
		refetchInterval: REFRESH
	});

const isMoving = (backups: Backup[] | undefined) => backups?.some(isBackupBusy);

/** Every backup there is, also those of deleted applications, newest first. */
export const useAllBackups = () =>
	useQuery({
		queryKey: ['backups'],
		queryFn: () => api<Backup[]>('GET', '/backups'),
		refetchInterval: ({ state }) =>
			state.status !== 'error' && isMoving(state.data) ? RUNNING_REFRESH : SIDEBAR_REFRESH
	});

export const useBackup = (id: string) =>
	useQuery({
		queryKey: ['backups', id],
		queryFn: () => api<BackupDetail>('GET', `/backups/${id}`),
		refetchInterval: ({ state: { data } }) =>
			data && (isBackupBusy(data) || data.restores.some(isBackupBusy)) ? RUNNING_REFRESH : REFRESH
	});

/** What an environment ran last, and what its visitors get: that, or the one before that worked. */
export function useEnvironment(app: AppDetail, environment: Environment) {
	const last = app.latest_deployments[environment] ?? undefined;
	const isLive = deploymentOutcome(last?.state) === 'succeeded';
	const { data: older } = useQuery({
		queryKey: [
			'apps',
			app.id,
			'live',
			environment,
			last && `${last.deployment_number}:${last.state.status}`
		],
		queryFn: async () => {
			// 3 is the status of the ones that worked.
			const query = `environment=${environment}&status=3&page=1&per_page=1`;
			const path = `/apps/${app.id}/deployments`;
			const [found] = (await api<DeploymentsPage>('GET', `${path}?${query}`)).data;
			if (!found) return null;
			return api<DeploymentDetail>('GET', `${path}/${found.deployment_number}`);
		},
		staleTime: Infinity,
		enabled: Boolean(last) && !isLive
	});
	return { last, live: isLive ? last : (older ?? undefined) };
}
