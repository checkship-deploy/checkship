import { describe, expect, test } from 'vitest';
import type { Backup, Restore } from './app-queries';
import {
	ageOf,
	backupDays,
	byTrigger,
	copiesOf,
	fitsFilters,
	formatBytes,
	kept,
	lastDays,
	lastVolumeBackup,
	nearStorage,
	periodOf,
	phaseOf,
	placeOnRuler,
	placesOf,
	restoreSteps,
	restoreToShow,
	roomByApp,
	roomByDay,
	usualSeconds
} from './backups';
import type { App, BackupStorage, Target } from './queries';

const today = new Date(2026, 10, 17, 15);

const backup = (day: number, size: number, other: Partial<Backup> = {}): Backup => ({
	id: `b${day}`,
	app: { id: 'a1', name: 'shop', deleted: false },
	environment: 'production',
	target: { id: 't1' },
	trigger: 'manual',
	status: 'succeeded',
	stop_containers: false,
	volumes: ['data'],
	result: { size, sha256: '', volumes: [{ key: 'data', size, files: 1 }] },
	local: true,
	stored: true,
	storage_id: 's1',
	not_running: [],
	requested_at: new Date(2026, 10, day, 10).toISOString(),
	requested_by: { id: 'u', email: 'you@example.com' },
	...other
});

const list = [
	backup(17, 0, { status: 'running', result: null, trigger: 'upload' }),
	backup(16, 0, { status: 'failed', result: null }),
	backup(15, 50, { stored: false }),
	backup(1, 100)
];

describe('backups', () => {
	test('are counted for each day, where the reader is', () => {
		expect(lastDays(3, today)).toEqual(['2026-11-15', '2026-11-16', '2026-11-17']);
		expect(backupDays(list, 3, today)).toEqual([
			{ date: '2026-11-15', succeeded: 1, failed: 0, other: 0 },
			{ date: '2026-11-16', succeeded: 0, failed: 1, other: 0 },
			{ date: '2026-11-17', succeeded: 0, failed: 0, other: 1 }
		]);
	});

	test('take room on the storage, or only on their target', () => {
		expect(kept(list)).toMatchObject({ stored: 100, local: 50, last: { id: 'b15' } });
		expect(kept([])).toEqual({ stored: 0, local: 0, last: undefined });
	});

	test('add up to the room they use, day after day', () => {
		expect(roomByDay(list, ['2026-10-31', '2026-11-01', '2026-11-14', '2026-11-15'])).toEqual([
			0, 100, 100, 150
		]);
	});

	test('are counted by what started them', () => {
		expect(byTrigger(list)).toEqual([
			['manual', 3],
			['upload', 1]
		]);
	});

	test('say when a volume was last saved', () => {
		expect(lastVolumeBackup(list, 'production', 'data')?.size).toBe(50);
		expect(lastVolumeBackup(list, 'staging', 'data')).toBeUndefined();
		expect(lastVolumeBackup(list, 'production', 'other')).toBeUndefined();
	});

	test('have a size people can read', () => {
		expect([0, 900, 18_400, 1_500_000_000].map((size) => formatBytes(size, 'en'))).toEqual([
			'0 B',
			'900 B',
			'18 KB',
			'1.4 GB'
		]);
	});
});

describe('where a backup is', () => {
	test.each([
		[{ status: 'pending' }, 'waiting'],
		[{ status: 'running' }, 'copying'],
		[{ status: 'running', step: 'storing' }, 'sending'],
		[{ status: 'failed', error_code: 'volume_copy_failed' }, 'failed'],
		[{ status: 'failed', error_code: 'cancelled' }, 'cancelled'],
		[{}, 'both'],
		[{ storage_id: 'near' }, 'bothHere'],
		[{ local: false }, 'stored'],
		[{ local: false, storage_id: 'near' }, 'stored'],
		[{ stored: false, store_error: 'storage_unreachable' }, 'onlyHere'],
		[{ stored: false }, 'local']
	] as [Partial<Backup>, string][])('%o is %s', (other, phase) => {
		expect(phaseOf(backup(1, 1, other), 'near')).toBe(phase);
	});

	test('a storage on the machine of checkship is no second place', () => {
		const target = (id: string, host?: string) =>
			({ id, provider: { kind: 'docker', data: { host } } }) as Target;
		const targets = [target('here'), target('far', 'example.com')];
		const storage = (target_id: string, mode = 'builtin') =>
			({ id: 's1', mode, target_id, endpoint: 's3.example.com' }) as BackupStorage;
		expect(nearStorage(storage('here'), targets)).toBe('s1');
		expect(nearStorage(storage('far'), targets)).toBeUndefined();
		expect(nearStorage(storage('here', 'external'), targets)).toBeUndefined();
		expect(nearStorage(undefined, targets)).toBeUndefined();
	});

	test('nor is an S3 storage that is an application there', () => {
		const targets = ['', 'example.com'].map(
			(host) => ({ id: host || 'here', provider: { kind: 'docker', data: { host } } }) as Target
		);
		const app = (name: string, production: string, staging: string) =>
			({ name, production_target: { id: production }, staging_target: { id: staging } }) as App;
		const apps = [app('files', 'here', 'example.com'), app('far', 'example.com', 'here')];
		const isNear = (endpoint: string) =>
			nearStorage({ id: 's1', mode: 'external', endpoint } as BackupStorage, targets, apps) ===
			's1';
		for (const endpoint of ['rustfs.files:9000', 's3.far-staging', 'localhost:9000', '127.0.0.1:1'])
			expect([endpoint, isNear(endpoint)]).toEqual([endpoint, true]);
		for (const endpoint of [
			'rustfs.files-staging:9000',
			'rustfs.far:9000',
			's3.files.com',
			'files',
			's3.example.com'
		])
			expect([endpoint, isNear(endpoint)]).toEqual([endpoint, false]);
	});

	test('its copies are counted by place', () => {
		expect(copiesOf(list)).toEqual({
			here: { count: 2, size: 150 },
			stored: { count: 1, size: 100 },
			single: 1,
			good: 2
		});
	});
});

describe('environments', () => {
	const now = today.getTime();
	const app = (id: string) => ({ id, name: id }) as App;

	test('the one that needs a backup most is first', () => {
		const backups = [
			backup(17, 1, { app: { id: 'fresh', name: 'fresh', deleted: false } }),
			backup(14, 1),
			backup(2, 1, { app: { id: 'late', name: 'late', deleted: false } }),
			backup(16, 1, { status: 'failed', app: { id: 'none', name: 'none', deleted: false } })
		];
		const keys = new Set(['fresh', 'a1', 'late', 'none'].map((id) => `${id}:production`));
		const places = placesOf(['fresh', 'a1', 'late', 'none', 'nodata'].map(app), backups, keys, now);
		expect(places.map((place) => [place.app.id, ageOf(place, now)])).toEqual([
			['none', 'never'],
			['late', 'old'],
			['a1', 'week'],
			['fresh', 'day']
		]);
		expect(places[0].backups).toHaveLength(1);
	});

	test('the ruler ends at now and gives the last days most room', () => {
		expect(placeOnRuler(0)).toBe(100);
		expect(placeOnRuler(30 * 1440)).toBe(0);
		expect(placeOnRuler(90 * 1440)).toBe(0);
		expect(100 - placeOnRuler(7 * 1440)).toBeCloseTo(48.3, 1);
	});

	test('the usual time leaves out the wait and the uploads', () => {
		const took = (seconds: number, other: Partial<Backup> = {}) =>
			backup(3, 1, {
				started_at: new Date(2026, 10, 3, 11).toISOString(),
				finished_at: new Date(2026, 10, 3, 11, 0, seconds).toISOString(),
				...other
			});
		const backups = [took(10), took(30), took(20), took(1, { trigger: 'upload' })];
		expect(usualSeconds(backups, 'a1', 'production')).toBe(20);
		// Nothing there yet: another environment of the same application says it.
		expect(usualSeconds(backups, 'a1', 'staging')).toBe(20);
		expect(usualSeconds(backups, 'other', 'production')).toBeUndefined();
	});
});

describe('a period', () => {
	const backups = [
		backup(17, 5, { status: 'running', result: null }),
		backup(16, 0, { status: 'failed', result: null, error_code: 'cancelled' }),
		backup(16, 0, { status: 'failed', result: null }),
		backup(15, 50, { stored: false }),
		backup(8, 100, { local: false })
	];
	const period = periodOf(backups, 7, today);

	test('has its days and the ones before', () => {
		expect(period.days).toHaveLength(7);
		expect(period.current).toMatchObject({ count: 2, rate: 0.5 });
		expect(period.previous).toMatchObject({ count: 1, rate: 1 });
	});
	test('counts what ended, without what was cancelled', () => {
		expect(period.succeeded).toEqual([0, 0, 0, 0, 1, 0, 0]);
		expect(period.failed).toEqual([0, 0, 0, 0, 0, 1, 0]);
	});
	test('has the room of each place, with what was there before', () => {
		expect(period.stored).toEqual([100, 100, 100, 100, 100, 100, 100]);
		expect(period.here).toEqual([0, 0, 0, 0, 50, 50, 50]);
	});
	test('says what takes the room', () => {
		const of = (id: string, size: number) =>
			backup(3, size, { app: { id, name: id, deleted: false } });
		const { rows, others, total } = roomByApp([of('a', 5), of('b', 9), of('a', 5), of('c', 1)], 2);
		expect(rows).toMatchObject([{ app: { id: 'a' }, count: 2, size: 10 }]);
		expect(others).toEqual({ apps: 2, count: 2, size: 10 });
		expect(total).toBe(20);
	});
});

test('filters are about the name, the volumes, the person and the state', () => {
	const none = { q: '', app: '', environment: '', state: '' };
	const one = backup(1, 1, { stored: false });
	expect(fitsFilters(one, none)).toBe(true);
	expect(fitsFilters(one, { ...none, q: ' DATA' })).toBe(true);
	expect(fitsFilters(one, { ...none, q: 'you@' })).toBe(true);
	expect(fitsFilters(one, { ...none, q: 'blog' })).toBe(false);
	expect(fitsFilters(one, { ...none, environment: 'staging' })).toBe(false);
	expect(fitsFilters(one, { ...none, state: 'single' })).toBe(true);
	expect(fitsFilters(one, { ...none, state: 'failed' })).toBe(false);
	// Someone wrote this one in the address.
	expect(fitsFilters(one, { ...none, state: 'odd' })).toBe(true);
});

describe('a restore', () => {
	const restore = (other: Partial<Restore>): Restore => ({
		id: 'r',
		app: { id: 'a1', name: 'shop', deleted: false },
		environment: 'production',
		status: 'running',
		volumes: ['data'],
		restored: [],
		snapshot_first: true,
		not_running: [],
		requested_at: today.toISOString(),
		requested_by: { id: 'u', email: 'you@example.com' },
		...other
	});
	const states = (other: Partial<Restore>) =>
		restoreSteps(restore(other)).map(({ name, state }) => `${name} ${state}`);

	test('says how far it is', () => {
		expect(states({ step: 'stopping' })).toEqual([
			'checking done',
			'saving done',
			'stopping busy',
			'replacing ahead',
			'starting ahead'
		]);
		expect(states({ status: 'pending' }).every((one) => one.endsWith('ahead'))).toBe(true);
		expect(states({ status: 'succeeded' }).every((one) => one.endsWith('done'))).toBe(true);
	});
	test('has no safety backup when nobody asked for it', () => {
		expect(states({ step: 'checking', snapshot_first: false })).toHaveLength(4);
	});
	test('broke where the volumes were replaced, also once they are back', () => {
		expect(states({ status: 'failed', step: 'putting_back' })[3]).toBe('replacing broken');
	});

	test('is shown while it matters', () => {
		const now = today.getTime();
		const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
		const shown = (other: Partial<Restore>) => restoreToShow([restore(other)], now) !== undefined;
		expect(shown({})).toBe(true);
		expect(shown({ status: 'succeeded', finished_at: ago(5) })).toBe(true);
		expect(shown({ status: 'succeeded', finished_at: ago(90) })).toBe(false);
		expect(shown({ status: 'failed', finished_at: ago(90) })).toBe(true);
		expect(shown({ status: 'failed', finished_at: ago(3000) })).toBe(false);
		// The application is still stopped.
		expect(shown({ status: 'failed', finished_at: ago(3000), outcome: 'stopped' })).toBe(true);
		expect(shown({ status: 'failed', finished_at: ago(5), error_code: 'cancelled' })).toBe(false);
		expect(restoreToShow([], now)).toBeUndefined();
	});
});
