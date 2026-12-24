import { useQuery } from '@tanstack/react-query';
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

/** Only what the sidebar shows. */
type State = { status: number; error_code?: string };
type App = {
	id: string;
	name: string;
	latest_deployments: { production?: { state: State } };
};

const SIDEBAR_REFRESH = 10_000;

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

const TARGET_FAILED = 1;

export const useFailingTargets = () =>
	useQuery({
		queryKey: ['targets'],
		queryFn: () => api<{ state: State }[]>('GET', '/targets'),
		refetchInterval: SIDEBAR_REFRESH,
		select: (targets) => targets.filter(({ state }) => state.status === TARGET_FAILED).length
	});

export const useQueuedJobs = () =>
	useQuery({
		queryKey: ['jobs'],
		queryFn: () => api<{ total: number }>('GET', '/jobs?page=1'),
		refetchInterval: SIDEBAR_REFRESH,
		select: ({ total }) => total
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
