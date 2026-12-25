import type { Page } from '@playwright/test';

/**
 * A server with a month of backups. Real ones would all be from the last seconds, so these answers
 * are made up, in the shape that the server gives.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MB = 1024 * 1024;

type Environment = 'production' | 'staging';

export type FakeBackup = {
	id: string;
	app: string;
	environment: Environment;
	/** When it was asked for. */
	at: number;
	status: 'pending' | 'running' | 'succeeded' | 'failed';
	/** Seconds. */
	took?: number;
	size?: number;
	error?: string;
	storeError?: string;
	trigger?: string;
	local?: boolean;
	stored?: boolean;
	storage?: string;
	step?: 'copying' | 'storing';
	notRunning?: string[];
	restores?: object[];
};

export type Storage = {
	id: string;
	mode: 'local' | 'builtin' | 'external';
	target_id: string | null;
	bucket: string;
	keep_local: boolean;
	status: 'ready' | 'configuring' | 'failed';
	error_code: string | null;
	problem: string | null;
	former: object[];
};

const COMPOSE: Record<string, string> = {
	'orders-db': 'services:\n  postgres:\n    image: postgres:18.7-alpine\n',
	uptime: 'services:\n  kuma:\n    image: louislam/uptime-kuma:2\n'
};
const VOLUMES: Record<string, [key: string, share: number, files: number][]> = {
	'orders-db': [['postgres-data', 1, 1284]],
	uptime: [['kuma-data', 1, 212]],
	'shop-web': [
		['uploads', 0.86, 9120],
		['sessions', 0.14, 1]
	],
	wiki: [['pages', 1, 640]],
	blog: [['content', 1, 330]]
};
const DELETED = 'old-blog';

const person = { id: 'person', email: 'admin@example.com' };
export const local = { id: 'target-local', name: 'Home server', url: 'https://apps.example.com' };
export const remote = { id: 'target-remote', name: 'Frankfurt', url: 'https://fra.example.com' };
const iso = (at: number) => new Date(at).toISOString();

/** Always the same history, so a picture of a page can be compared with the last one. */
function history(now: number): FakeBackup[] {
	const all: FakeBackup[] = [];
	const add = (one: Omit<FakeBackup, 'id' | 'status'> & { status?: FakeBackup['status'] }) =>
		all.push({
			id: `backup-${all.length + 1}`,
			status: one.error ? 'failed' : 'succeeded',
			took: 14 + (all.length % 5) * 4,
			local: !one.error,
			stored: !one.error,
			storage: 'storage-now',
			...one
		});
	for (let day = 27; day >= 1; day--) {
		add({
			app: 'orders-db',
			environment: 'production',
			at: now - day * DAY - 2 * HOUR,
			size: (410 + (27 - day) * 4) * MB,
			error: day === 9 ? 'target_connect_failed' : undefined
		});
		if (day % 3 === 0) {
			add({
				app: 'shop-web',
				environment: 'production',
				at: now - day * DAY - 5 * HOUR,
				size: (1200 + (27 - day) * 9) * MB,
				trigger: day === 12 ? 'before_restore' : 'manual',
				local: day < 15
			});
		}
		if (day % 11 === 0) {
			add({
				app: 'uptime',
				environment: 'production',
				at: now - day * DAY - 6 * HOUR,
				size: 38 * MB
			});
		}
	}
	add({
		app: DELETED,
		environment: 'production',
		at: now - 20 * DAY,
		size: 96 * MB,
		trigger: 'before_delete'
	});
	add({
		app: 'wiki',
		environment: 'staging',
		at: now - 3 * DAY - HOUR,
		size: 12 * MB,
		stored: false,
		storeError: 'storage_unreachable'
	});
	add({
		app: 'wiki',
		environment: 'production',
		at: now - 5 * HOUR,
		error: 'volume_copy_failed'
	});
	return all;
}

export type World = {
	backups: FakeBackup[];
	storage: Storage;
	/** What an application keeps, by name. Nothing when its target doesn't answer. */
	volumes: Record<string, string[] | undefined>;
	/** Changes that were asked for, such as "POST /backups/a/retry", with what was sent. */
	sent: { call: string; body: unknown }[];
	/** Addresses that match don't answer. */
	broken?: RegExp;
	/** How the server answers a change. A status over 399 is a refusal. */
	refuse?: (call: string) => { code: string; detail?: object } | undefined;
	/** The application the page sees, by name. */
	idOf: (name: string) => string;
};

/** Answers for the page from now on. Change the world, and the page follows by itself. */
export async function withWorld(page: Page, now = Date.now()): Promise<World> {
	const world: World = {
		backups: history(now),
		storage: {
			id: 'storage-now',
			mode: 'external',
			target_id: null,
			bucket: 'company-backups',
			keep_local: true,
			status: 'ready',
			error_code: null,
			problem: null,
			former: []
		},
		volumes: Object.fromEntries(
			Object.entries(VOLUMES).map(([app, volumes]) => [app, volumes.map(([key]) => key)])
		),
		sent: [],
		idOf: (name) => `app-${name}`
	};
	const names = Object.keys(VOLUMES);
	const appOf = (name: string) => ({
		id: world.idOf(name),
		name,
		deleted: name === DELETED
	});

	const toBackup = (one: FakeBackup) => {
		const end = one.took === undefined ? null : iso(one.at + 1000 + one.took * 1000);
		const { size } = one;
		return {
			id: one.id,
			app: appOf(one.app),
			environment: one.environment,
			target: { id: remote.id, name: remote.name },
			trigger: one.trigger ?? 'manual',
			status: one.status,
			stop_containers: true,
			volumes: (VOLUMES[one.app] ?? [['content']]).map(([key]) => key),
			result:
				one.status === 'succeeded' && size !== undefined
					? {
							size,
							sha256: 'c2b9'.repeat(16),
							volumes: (VOLUMES[one.app] ?? [['content', 1, 80]]).map(([key, share, files]) => ({
								key,
								size: Math.round(size * share),
								files
							})),
							skipped: []
						}
					: null,
			local: one.status === 'succeeded' && one.local !== false,
			stored: one.status === 'succeeded' && one.stored !== false && world.storage.mode !== 'local',
			storage_id: one.storage ?? '',
			store_error: one.storeError ?? null,
			step: one.step ?? null,
			not_running: one.notRunning ?? [],
			error_code: one.error ?? null,
			requested_at: iso(one.at),
			requested_by: person,
			started_at: one.status === 'pending' ? null : iso(one.at + 1000),
			finished_at: one.status === 'pending' || one.status === 'running' ? null : end
		};
	};
	const newest = () => world.backups.toSorted((a, b) => b.at - a.at).map(toBackup);

	const deployment = (app: string, environment: Environment) => ({
		app_id: world.idOf(app),
		deployment_number: 4,
		environment,
		target: { ...remote, status: 2 },
		source: { discriminator: 'raw', data: COMPOSE[app] ?? 'services: {}\n' },
		state: {
			status: 3,
			error_code: null,
			started_at: iso(now - 60 * DAY),
			finished_at: iso(now - 60 * DAY + 40_000)
		},
		requested_at: iso(now - 60 * DAY),
		requested_by: person
	});
	const toApp = (name: string) => ({
		id: world.idOf(name),
		name,
		cleanup_requested_at: null,
		created_at: iso(now - 200 * DAY),
		created_by: person,
		latest_deployments: {
			production: deployment(name, 'production'),
			staging: name === 'wiki' ? deployment(name, 'staging') : null
		},
		production_target: remote,
		staging_target: remote,
		production: { target: remote, vars: {} },
		staging: { target: remote, vars: {} }
	});

	const answer = (path: string, query: URLSearchParams): object | undefined => {
		if (path === '/apps') return names.map(toApp);
		if (path === '/targets') {
			return [
				{ ...local, provider: { kind: 'docker', data: { host: null } }, state: { status: 2 } },
				{
					...remote,
					provider: { kind: 'docker', data: { host: 'fra.example.com', user: 'deploy', port: 22 } },
					state: { status: 2 }
				}
			];
		}
		if (path === '/backups') return newest();
		if (path === '/backup-storage') {
			const isExternal = world.storage.mode === 'external';
			return {
				endpoint: isExternal ? 'garage.example.com:3900' : '',
				region: isExternal ? 'garage' : '',
				prefix: '',
				access_key: isExternal ? 'GK31c2f218a2e44f485b94239e' : '',
				secret_key: isExternal ? '********' : '',
				use_ssl: true,
				path_style: true,
				updated_at: iso(now - 90 * DAY),
				image: 'versity/versitygw:v1.11.0',
				helper_image: 'busybox:1.37',
				max_upload_size: 2048 * MB,
				...world.storage
			};
		}
		const [, area, id, part] = path.split('/');
		if (area === 'backups' && id && !part) {
			const found = newest().find((one) => one.id === id);
			const restores = world.backups.find((one) => one.id === id)?.restores ?? [];
			return found && { ...found, restores };
		}
		const name = area === 'apps' && names.find((one) => world.idOf(one) === id);
		if (!name) return undefined;
		if (!part) return toApp(name);
		if (part === 'backups') return newest().filter(({ app }) => app.id === id);
		if (part === 'volumes') {
			const keys =
				query.get('environment') === 'staging' && name !== 'wiki' ? [] : world.volumes[name];
			return (
				keys && {
					volumes: keys.map((key) => ({ key, docker_name: `${name}_${key}`, services: ['web'] })),
					skipped: []
				}
			);
		}
		return undefined;
	};

	await page.route('**/api/v1/**', (route) => {
		const { pathname, searchParams } = new URL(route.request().url());
		const path = pathname.replace('/api/v1', '');
		const method = route.request().method();
		if (path === '/events' || path.startsWith('/sessions')) return route.fallback();
		if (world.broken?.test(path)) return route.fulfill({ status: 500, body: '' });
		if (method !== 'GET') {
			const call = `${method} ${path}`;
			const isForm = route.request().headers()['content-type']?.startsWith('multipart/');
			world.sent.push({ call, body: isForm ? undefined : route.request().postDataJSON() });
			const refused = world.refuse?.(call);
			if (refused) {
				return route.fulfill({
					status: 400,
					json: { code: refused.code, detail: refused.detail ?? null }
				});
			}
			if (method === 'POST' && /^\/apps\/[^/]+\/backups(\/upload)?$/.test(path)) {
				const body = isForm ? {} : (route.request().postDataJSON() as Partial<FakeBackup>);
				const made: FakeBackup = {
					id: `backup-new-${world.sent.length}`,
					app: names.find((one) => path.includes(`/${world.idOf(one)}/`))!,
					environment: body.environment ?? 'production',
					at: Date.now(),
					status: isForm ? 'succeeded' : 'pending',
					...(isForm && { size: 5 * MB, took: 1, trigger: 'upload', stored: false })
				};
				world.backups.push(made);
				return route.fulfill({ json: toBackup(made) });
			}
			return route.fulfill({ status: 204, body: '' });
		}
		const json = answer(path, searchParams);
		if (json) return route.fulfill({ json });
		if (/^\/(apps|backups)\/.+/.test(path)) {
			const isVolumes = path.endsWith('/volumes');
			return route.fulfill({
				status: isVolumes ? 400 : 404,
				json: { code: isVolumes ? 'target_connect_failed' : 'not_found' }
			});
		}
		return route.fallback();
	});
	return world;
}
