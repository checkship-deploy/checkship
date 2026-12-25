import { describe, expect, it } from 'vitest';
import { knownOf, lastFinished, liveOf, median, movedLast, repairOf, usualTime } from './overview';
import type { App, Deployment, Environment } from './queries';

const NOW = Date.parse('2026-12-24T12:00:00Z');
const at = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

/** 0 pending, 1 running, 2 failed, 3 succeeded. */
const one = (
	number: number,
	status: number,
	minutes: number,
	{ took = 1, environment = 'production', code = '' } = {}
) =>
	({
		app_id: 'shop',
		deployment_number: number,
		environment: environment as Environment,
		requested_at: at(minutes),
		state: {
			status,
			error_code: code || null,
			started_at: status > 0 ? at(minutes) : null,
			finished_at: status > 1 ? at(minutes - took) : null
		}
	}) as Deployment;

const app = (id: string, production?: Deployment, staging?: Deployment) =>
	({ id, latest_deployments: { production: production ?? null, staging: staging ?? null } }) as App;

describe('what happens now', () => {
	it('knows the one that runs while a newer one waits behind it', () => {
		const [waits, runs] = [one(2, 0, 1), one(1, 1, 2)];
		expect(liveOf(knownOf(app('a', waits), [waits, runs]))).toEqual({
			running: [runs],
			waiting: [waits],
			ended: undefined
		});
		// The list can be older than the application.
		const ended = one(1, 3, 2);
		expect(liveOf(knownOf(app('a', ended), [runs]))).toEqual({
			running: [],
			waiting: [],
			ended
		});
	});

	it('starts with the oldest, and shows what ended last', () => {
		const known = [one(6, 0, 1), one(5, 0, 2), one(4, 1, 3), one(3, 1, 4)];
		const long = one(1, 3, 30, { took: 25 });
		const { running, waiting, ended } = liveOf([...known, one(2, 2, 20), long]);
		expect(running.map(({ deployment_number }) => deployment_number)).toEqual([3, 4]);
		expect(waiting.map(({ deployment_number }) => deployment_number)).toEqual([5, 6]);
		expect(ended).toBe(long);
	});

	it('puts what is on its way first, then the newest', () => {
		const apps = [
			app('never'),
			app('old', one(1, 3, 90)),
			app('new', one(1, 2, 10)),
			app('runs', one(1, 1, 50))
		];
		expect(movedLast(apps).map(({ id }) => id)).toEqual(['runs', 'new', 'old']);
		expect(movedLast(apps, 2)).toHaveLength(2);
	});

	it('knows the last one that ended, without the cancelled ones', () => {
		const failed = one(3, 2, 9);
		const all = [one(5, 1, 1), one(4, 2, 5, { code: 'deployment_cancelled' }), failed];
		expect(lastFinished(all, 'production')).toBe(failed);
		expect(lastFinished(all, 'staging')).toBeUndefined();
	});
});

describe('the usual time', () => {
	it('is the middle of the ones that worked there', () => {
		const all = [
			one(4, 3, 50, { took: 3 }),
			one(3, 2, 50, { took: 40 }),
			one(2, 3, 50, { took: 1 }),
			one(1, 3, 50, { took: 9, environment: 'staging' })
		];
		expect(usualTime(all, 'production')).toBe(120);
		expect(usualTime(all, 'staging')).toBe(540);
	});

	it('uses the other environment when there is nothing else', () => {
		expect(usualTime([one(1, 3, 50, { took: 2, environment: 'staging' })], 'production')).toBe(120);
		expect(usualTime([], 'production')).toBeUndefined();
	});

	it('has a median for an odd and an even count', () => {
		expect(median([3, 1, 2])).toBe(2);
		expect(median([4, 1, 2, 3])).toBe(2.5);
		expect(median([])).toBeUndefined();
	});
});

describe('what came after a failure', () => {
	const failed = one(2, 2, 90);

	it('names the first one that worked', () => {
		const first = one(4, 3, 70);
		const { worked, isFirst } = repairOf(failed, [one(5, 3, 60), first, one(3, 2, 80), failed]);
		expect(worked).toBe(first);
		expect(isFirst).toBe(true);
	});

	it('only knows that it works when the list ends before the failure', () => {
		expect(repairOf(failed, [one(9, 3, 10), one(8, 3, 20)])).toMatchObject({ isFirst: false });
	});

	it('knows the one that is on its way, and that nothing came', () => {
		const runs = one(3, 1, 1);
		expect(repairOf(failed, [runs, failed])).toEqual({
			worked: undefined,
			isFirst: true,
			next: runs
		});
		expect(repairOf(failed, [failed]).next).toBeUndefined();
	});
});
