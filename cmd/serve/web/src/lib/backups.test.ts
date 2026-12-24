import { describe, expect, test } from 'vitest';
import type { Backup } from './app-queries';
import {
	backupDays,
	byTrigger,
	formatBytes,
	kept,
	lastDays,
	lastVolumeBackup,
	roomByDay
} from './backups';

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
