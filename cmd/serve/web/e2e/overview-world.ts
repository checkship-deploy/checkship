import type { Page } from '@playwright/test';

/**
 * A server with a few weeks of deployments. Real ones would all be from the last seconds, so these
 * answers are made up, in the shape that the server gives. Everything is counted from one list, so
 * the blocks of the page agree with each other.
 */

const MINUTE = 60_000;
const DAY = 86_400_000;

export type Fake = {
	app: string;
	number: number;
	environment: 'production' | 'staging';
	/** When it was asked for. */
	at: number;
	/** Seconds. Nothing while it runs or waits. */
	took?: number;
	error?: string;
	/** It has not started. */
	waits?: boolean;
};

const APPS = ['shop-api', 'shop-web', 'blog', 'analytics', 'mail-relay', 'status-page', 'wiki'];
const person = { id: 'person', email: 'admin@example.com' };
const local = { id: 'target-local', name: 'Home server', url: 'https://apps.example.com' };
const remote = { id: 'target-remote', name: 'Frankfurt', url: 'https://fra.example.com' };

/** Always the same history, so a picture of the page can be compared with the last one. */
function history(now: number): Fake[] {
	const all: Fake[] = [];
	const numbers = new Map(APPS.map((app) => [app, 0]));
	for (let day = 120; day >= 0; day--) {
		const count = (day * 7 + 3) % 11 === 0 ? 0 : ((day * 5) % 4) + 1;
		for (let one = 0; one < count; one++) {
			const app = APPS[(day * 3 + one * 2) % 6];
			const number = numbers.get(app)! + 1;
			numbers.set(app, number);
			const isBad = (day * 13 + one * 5) % 17 === 0;
			all.push({
				app,
				number,
				environment: (day + one) % 3 ? 'production' : 'staging',
				at: now - day * DAY - (count - one) * 47 * MINUTE,
				took: 24 + ((day * 11 + one * 29) % 70),
				error: isBad ? ['compose_failed', 'git_clone_failed'][day % 2] : undefined
			});
		}
	}
	const next = (app: string, more: Omit<Fake, 'app' | 'number'>) => {
		numbers.set(app, numbers.get(app)! + 1);
		all.push({ app, number: numbers.get(app)!, ...more });
	};
	next('blog', {
		environment: 'production',
		at: now - 34 * MINUTE,
		took: 9,
		error: 'compose_failed'
	});
	next('analytics', { environment: 'staging', at: now - 22 * MINUTE, took: 51 });
	next('shop-web', { environment: 'staging', at: now - 0.4 * MINUTE, waits: true });
	next('shop-api', { environment: 'production', at: now - 0.6 * MINUTE });
	return all;
}

const iso = (at: number) => new Date(at).toISOString();
const median = (values: number[]) =>
	values.length ? values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] : null;

const targetOf = ({ environment }: Fake) => (environment === 'production' ? remote : local);

const toDeployment = (one: Fake) => ({
	app_id: one.app,
	deployment_number: one.number,
	environment: one.environment,
	target: { ...targetOf(one), status: 2 },
	source: { discriminator: 'git', data: { branch: 'main', hash: '9f3c1d27aa0b4e5f' } },
	state: {
		status: one.waits ? 0 : one.took === undefined ? 1 : one.error ? 2 : 3,
		error_code: one.error ?? null,
		started_at: one.waits ? null : iso(one.at + 1000),
		finished_at: one.took === undefined ? null : iso(one.at + 1000 + one.took * 1000)
	},
	requested_at: iso(one.at),
	requested_by: person
});

function count(all: Fake[]) {
	const done = all.filter(({ took }) => took !== undefined);
	const failed = done.filter(({ error }) => error).length;
	const times = done.filter(({ error }) => !error).map(({ took }) => took!);
	return {
		succeeded: done.length - failed,
		failed,
		other: all.length - done.length,
		median_duration: median(times),
		max_duration: times.length ? Math.max(...times) : null
	};
}

function period(all: Fake[]) {
	const { succeeded, failed, ...rest } = count(all);
	return {
		deployments: all.length,
		succeeded,
		failed,
		...rest,
		success_rate: succeeded + failed ? succeeded / (succeeded + failed) : null,
		median_recovery: failed ? 1260 : null,
		recoveries: failed
	};
}

const dayOf = (at: number) => {
	const day = new Date(at);
	return [day.getFullYear(), day.getMonth() + 1, day.getDate()]
		.map((part) => String(part).padStart(2, '0'))
		.join('-');
};

function summary(all: Fake[], days: number, now: number) {
	const midnight = new Date(now).setHours(0, 0, 0, 0);
	const from = midnight - (days - 1) * DAY;
	const current = all.filter(({ at }) => at >= from);
	const errors = new Map<string, number>();
	for (const { error } of current) if (error) errors.set(error, (errors.get(error) ?? 0) + 1);
	return {
		days,
		from: iso(from),
		until: iso(now),
		apps: APPS.length,
		current: period(current),
		previous: period(all.filter(({ at }) => at < from && at >= from - days * DAY)),
		series: Array.from({ length: days }, (_, index) => {
			const date = dayOf(from + index * DAY + DAY / 2);
			return { date, ...count(current.filter(({ at }) => dayOf(at) === date)) };
		}),
		by_environment: ['production', 'staging'].map((environment) => {
			const only = current.filter((one) => one.environment === environment);
			const { succeeded, failed } = count(only);
			return { environment, deployments: only.length, succeeded, failed };
		}),
		errors: [...errors]
			.map(([code, count]) => ({ code, count }))
			.toSorted((a, b) => b.count - a.count),
		recovery: { environment: 'production' }
	};
}

export type World = {
	deployments: Fake[];
	/** Every address that was asked for, below /api/v1. */
	asked: string[];
	/** Addresses that match don't answer. */
	broken?: RegExp;
	target: { status: number; error: string | null };
	jobs: object[];
};

/** Answers for the page from now on. Change the world, and the page follows by itself. */
export async function withWorld(page: Page, now = Date.now()): Promise<World> {
	const world: World = {
		deployments: history(now),
		asked: [],
		target: { status: 1, error: 'ssh: handshake failed: connection refused' },
		jobs: [
			{
				id: 'job-failed',
				resource_id: 'target-local',
				group: 'deployment.target.configure.target-local',
				message_name: 'deployment.command.configure_target',
				message_data: '{"id":"target-local"}',
				queued_at: iso(now - 9 * MINUTE),
				not_before: iso(now + 20_000),
				error_code: 'connection refused',
				policy: 0,
				retrieved: false
			}
		]
	};
	const newest = (all: Fake[]) => all.toSorted((a, b) => b.at - a.at);

	const answer = (path: string, query: URLSearchParams): object | undefined => {
		const environment = query.get('environment');
		const all = world.deployments.filter((one) => !environment || one.environment === environment);
		const page = Number(query.get('page') ?? 1);
		const size = Number(query.get('per_page') ?? 10);
		const cut = <T>(list: T[]) => ({
			data: list.slice((page - 1) * size, page * size),
			total: list.length
		});

		if (path === '/apps') {
			return APPS.map((app) => {
				const last = (environment: string) => {
					const one = newest(world.deployments).find(
						(one) => one.app === app && one.environment === environment
					);
					return one ? toDeployment(one) : null;
				};
				return {
					id: app,
					name: app,
					cleanup_requested_at: null,
					created_at: iso(now - 200 * DAY),
					created_by: person,
					latest_deployments: { production: last('production'), staging: last('staging') },
					production_target: remote,
					staging_target: local
				};
			});
		}
		if (path === '/targets') {
			const provider = { kind: 'docker', data: { host: null } };
			return [
				{
					...local,
					provider,
					state: { status: world.target.status, error_code: world.target.error }
				},
				{
					...remote,
					provider: { kind: 'docker', data: { host: 'fra.example.com', user: 'deploy', port: 22 } },
					state: { status: 2, error_code: null }
				}
			];
		}
		if (path === '/jobs') {
			const status = query.get('status');
			const data = world.jobs.filter(
				(job) => !status || (status === 'failed' && 'error_code' in job)
			);
			return { data, total: data.length };
		}
		if (path === '/dashboard/summary') return summary(all, Number(query.get('range')), now);
		if (path === '/dashboard/apps') {
			const from = now - Number(query.get('range')) * DAY;
			const rows = APPS.map((app) => {
				const only = all.filter((one) => one.app === app && one.at >= from);
				const { deployments, succeeded, failed, success_rate } = period(only);
				const last = newest(only)[0];
				return {
					...{ id: app, name: app, deployments, succeeded, failed, success_rate },
					last_deployment: last ? iso(last.at) : null
				};
			});
			const by = query.get('sort');
			rows.sort((a, b) =>
				by === 'failures'
					? b.failed - a.failed
					: by === 'recent'
						? (b.last_deployment ?? '').localeCompare(a.last_deployment ?? '')
						: b.deployments - a.deployments
			);
			return cut(rows);
		}
		if (path === '/dashboard/activity') {
			const from = query.has('range') ? now - Number(query.get('range')) * DAY : 0;
			const list = newest(all).filter(
				({ at, error }) => at >= from && (query.get('status') !== '2' || error)
			);
			const start = Number(query.get('cursor') ?? 0);
			const end = start + Number(query.get('limit'));
			return {
				data: list.slice(start, end).map(toDeployment),
				next_cursor: end < list.length ? String(end) : null
			};
		}
		const app = /^\/apps\/([^/]+)\/deployments$/.exec(path)?.[1];
		if (app) return cut(newest(all.filter((one) => one.app === app)).map(toDeployment));
		return undefined;
	};

	await page.route('**/api/v1/**', (route) => {
		const { pathname, search, searchParams } = new URL(route.request().url());
		const path = pathname.replace('/api/v1', '');
		if (route.request().method() !== 'GET') return route.fallback();
		if (path === '/events') return route.fallback();
		world.asked.push(path + search);
		if (world.broken?.test(path)) return route.fulfill({ status: 500, body: '' });
		if (path.endsWith('/logs')) {
			return route.fulfill({
				contentType: 'text/plain',
				body: '[STEP] building images\n[INFO] #12 RUN npm ci --omit=dev\n'
			});
		}
		const json = answer(path, searchParams);
		return json ? route.fulfill({ json }) : route.fallback();
	});
	return world;
}
