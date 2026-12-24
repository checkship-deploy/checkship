import type { Backup, BackupTrigger } from './app-queries';
import { dayKey } from './timeline';
import type { Environment } from './queries';

/** The last days, oldest first, as YYYY-MM-DD where the reader is. The last one is today. */
export const lastDays = (count: number, today = new Date()): string[] =>
	Array.from({ length: count }, (_, index) => {
		const back = count - 1 - index;
		// At noon, so a change of clock never skips a day.
		return dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - back, 12));
	});

export type BackupDay = { date: string; succeeded: number; failed: number; other: number };

export function backupDays(backups: Backup[], count: number, today = new Date()): BackupDay[] {
	const days = lastDays(count, today).map((date) => ({ date, succeeded: 0, failed: 0, other: 0 }));
	const byDate = new Map(days.map((day) => [day.date, day]));
	for (const { requested_at, status } of backups) {
		const day = byDate.get(dayKey(requested_at));
		if (!day) continue;
		if (status === 'succeeded' || status === 'failed') day[status]++;
		else day.other++;
	}
	return days;
}

/** How much room the backups that are still kept took at the end of each day. */
export function roomByDay(backups: Backup[], days: string[]): number[] {
	const good = backups
		.filter(({ status }) => status === 'succeeded')
		.map(({ requested_at, result }) => ({ day: dayKey(requested_at), size: result?.size ?? 0 }));
	return days.map((date) =>
		good.reduce((sum, { day, size }) => (day <= date ? sum + size : sum), 0)
	);
}

/** What is kept now, out of the backups that worked. */
export function kept(backups: Backup[]) {
	const good = backups.filter(({ status }) => status === 'succeeded');
	const size = (list: Backup[]) => list.reduce((sum, one) => sum + (one.result?.size ?? 0), 0);
	return {
		stored: size(good.filter(({ stored }) => stored)),
		local: size(good.filter(({ stored, local }) => !stored && local)),
		// The API gives the newest first.
		last: good[0]
	};
}

/** Backups by what started them, the most common first. */
export function byTrigger(backups: Backup[]): [BackupTrigger, number][] {
	const counts = new Map<BackupTrigger, number>();
	for (const { trigger } of backups) counts.set(trigger, (counts.get(trigger) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1]);
}

/** The last good backup that has a volume, and the size it had then. */
export function lastVolumeBackup(backups: Backup[], environment: Environment, volume: string) {
	for (const { environment: from, status, result, requested_at } of backups) {
		if (from !== environment || status !== 'succeeded') continue;
		const found = result?.volumes.find(({ key }) => key === volume);
		if (found) return { at: requested_at, size: found.size };
	}
	return undefined;
}

/** 0 B, 18 KB, 1.4 GB. */
export function formatBytes(bytes: number, locale: string): string {
	const units = ['B', 'KB', 'MB', 'GB', 'TB'];
	let value = bytes;
	let unit = 0;
	while (value >= 1024 && unit < units.length - 1) {
		value /= 1024;
		unit++;
	}
	const maximumFractionDigits = unit > 0 && value < 10 ? 1 : 0;
	return `${value.toLocaleString(locale, { maximumFractionDigits })} ${units[unit]}`;
}
