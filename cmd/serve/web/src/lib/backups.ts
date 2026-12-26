import { isBackupBusy, type Backup, type BackupTrigger, type Restore } from './app-queries';
import { median } from './overview';
import {
	ENVIRONMENTS,
	type App,
	type BackupStorage,
	type Environment,
	type Target
} from './queries';
import { connection } from './targets';
import { dayKey } from './timeline';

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
	for (const one of backups) {
		const { requested_at, status } = one;
		const day = byDate.get(dayKey(requested_at));
		if (!day) continue;
		if (status === 'succeeded' || (status === 'failed' && !isCancelled(one))) day[status]++;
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

const MINUTE = 60_000;
const DAY = 1440;

export const isGood = ({ status }: Backup) => status === 'succeeded';
/** Stored as failed, but someone chose it. */
export const isCancelled = ({ error_code }: { error_code?: string | null }) =>
	error_code === 'cancelled';
const sizeOf = ({ result }: Backup) => result?.size ?? 0;

export type BackupPhase =
	| 'waiting'
	| 'copying'
	| 'sending'
	| 'cancelled'
	| 'failed'
	/** The storage did not take it. */
	| 'onlyHere'
	| 'both'
	/** Its storage runs on the server of checkship too, so one loss takes both. */
	| 'bothHere'
	| 'stored'
	| 'local';

/** Where a backup is. `near` is a storage that runs on the same machine as checkship. */
export function phaseOf(backup: Backup, near?: string): BackupPhase {
	const { status, step, store_error, local, stored, storage_id } = backup;
	if (status === 'pending') return 'waiting';
	if (status === 'running') return step === 'storing' ? 'sending' : 'copying';
	if (status === 'failed') return isCancelled(backup) ? 'cancelled' : 'failed';
	if (local && stored) return near !== undefined && storage_id === near ? 'bothHere' : 'both';
	if (stored) return 'stored';
	return store_error ? 'onlyHere' : 'local';
}

/**
 * Whether an S3 address is on the machine of checkship: the machine itself, or the name other
 * applications reach one of its applications at (<service>.<app>, with -staging in staging).
 */
export function isOnThisServer(endpoint: string, targets: Target[], apps: App[]): boolean {
	const host = endpoint.trim().toLowerCase().replace(/:\d+$/, '');
	if (/^(localhost|127(\.\d+){3}|\[::1\]|host\.docker\.internal)$/.test(host)) return true;
	const [service, name, ...rest] = host.split('.');
	if (!service || !name || rest.length > 0) return false;
	return ENVIRONMENTS.some((environment) =>
		apps.some((app) => {
			if (name !== `${app.name}${environment === 'staging' ? '-staging' : ''}`) return false;
			const target = targets.find(({ id }) => id === app[`${environment}_target`]?.id);
			return target !== undefined && !connection(target);
		})
	);
}

/** The storage in use, when losing the server of checkship loses it too. */
export function nearStorage(
	storage?: BackupStorage,
	targets: Target[] = [],
	apps: App[] = []
): string | undefined {
	if (storage?.mode === 'external')
		return isOnThisServer(storage.endpoint, targets, apps) ? storage.id : undefined;
	if (storage?.mode !== 'builtin') return undefined;
	const target = targets.find(({ id }) => id === storage.target_id);
	return target && !connection(target) ? storage.id : undefined;
}

/** Seconds a backup ran, without the time it waited. */
export const secondsOf = ({ started_at, requested_at, finished_at }: Backup) =>
	finished_at
		? Math.max(0, (Date.parse(finished_at) - Date.parse(started_at ?? requested_at)) / 1000)
		: 0;

/** Seconds one like this takes: half of the good ones there were faster. */
export function usualSeconds(backups: Backup[], app: string, environment: Environment) {
	const good = backups.filter(
		(one) => isGood(one) && one.trigger !== 'upload' && one.app.id === app
	);
	const there = good.filter((one) => one.environment === environment);
	return median((there.length > 0 ? there : good).slice(0, 10).map(secondsOf));
}

/** An environment that keeps data, with its backups, newest first. */
export type Place = {
	key: string;
	app: { id: string; name: string };
	environment: Environment;
	backups: Backup[];
	/** The last good one. */
	last?: Backup;
	/** One that runs or waits. */
	busy?: Backup;
};
export type Age = 'never' | 'old' | 'week' | 'day';
export const AGES: Age[] = ['never', 'old', 'week', 'day'];

export const minutesSince = (value: string, now: number) =>
	Math.max(0, (now - Date.parse(value)) / MINUTE);

/** How much would be lost by going back to the last good one. */
export function ageOf({ last }: Pick<Place, 'last'>, now: number): Age {
	if (!last) return 'never';
	const age = minutesSince(last.requested_at, now);
	return age < DAY ? 'day' : age < 7 * DAY ? 'week' : 'old';
}

export const placeKey = (app: string, environment: Environment) => `${app}:${environment}`;

/** The environments of these keys, the ones that need a backup most first. */
export function placesOf(apps: App[], backups: Backup[], keys: Set<string>, now: number): Place[] {
	const by = new Map<string, Backup[]>();
	for (const one of backups) {
		const key = placeKey(one.app.id, one.environment);
		if (keys.has(key)) by.set(key, [...(by.get(key) ?? []), one]);
	}
	const places = apps.flatMap(({ id, name }) =>
		ENVIRONMENTS.flatMap((environment): Place[] => {
			const key = placeKey(id, environment);
			if (!keys.has(key)) return [];
			const own = by.get(key) ?? [];
			return [
				{
					key,
					app: { id, name },
					environment,
					backups: own,
					last: own.find(isGood),
					// The oldest goes first.
					busy:
						own.findLast(({ status }) => status === 'running') ??
						own.findLast(({ status }) => status === 'pending')
				}
			];
		})
	);
	return places.toSorted(
		(a, b) =>
			AGES.indexOf(ageOf(a, now)) - AGES.indexOf(ageOf(b, now)) ||
			(a.last?.requested_at ?? '').localeCompare(b.last?.requested_at ?? '')
	);
}

/** The ruler ends here. */
export const RULER_MINUTES = 30 * DAY;

/** Where a moment is on the ruler, in percent. Now is at the end, and the last days have most room. */
export const placeOnRuler = (minutes: number) =>
	(1 - Math.sqrt(Math.min(minutes, RULER_MINUTES) / RULER_MINUTES)) * 100;

/** All copies, wherever they are. */
export function copiesOf(backups: Backup[]) {
	const good = backups.filter(isGood);
	const count = (list: Backup[]) => ({
		count: list.length,
		size: list.reduce((sum, one) => sum + sizeOf(one), 0)
	});
	return {
		here: count(good.filter(({ local }) => local)),
		stored: count(good.filter(({ stored }) => stored)),
		single: good.filter(({ local, stored }) => !(local && stored)).length,
		good: good.length
	};
}

export type BackupPeriod = {
	days: string[];
	current: { count: number; rate: number | null; seconds?: number; list: Backup[] };
	previous: BackupPeriod['current'];
	/** For each day. */
	succeeded: number[];
	failed: number[];
	/** Bytes at the end of each day, of what is still kept. */
	stored: number[];
	here: number[];
};

/** The last days, and the same number of days before them. */
export function periodOf(backups: Backup[], range: number, today = new Date()): BackupPeriod {
	const all = lastDays(range * 2, today);
	const days = all.slice(range);
	const first = [all[0], days[0]];
	const over = backups.filter((one) => !isBackupBusy(one) && !isCancelled(one));
	const dated = over.map((one) => ({ one, day: dayKey(one.requested_at) }));
	const sum = (from: string, until?: string): BackupPeriod['current'] => {
		const list = dated
			.filter(({ day }) => day >= from && (!until || day < until))
			.map(({ one }) => one);
		const good = list.filter(isGood);
		return {
			list,
			count: list.length,
			rate: list.length ? good.length / list.length : null,
			seconds: median(good.filter(({ trigger }) => trigger !== 'upload').map(secondsOf))
		};
	};
	const countOn = (date: string, wanted: boolean) =>
		dated.filter(({ one, day }) => day === date && isGood(one) === wanted).length;
	return {
		days,
		current: sum(first[1]),
		previous: sum(first[0], first[1]),
		succeeded: days.map((date) => countOn(date, true)),
		failed: days.map((date) => countOn(date, false)),
		stored: roomByDay(
			over.filter(({ stored }) => stored),
			days
		),
		here: roomByDay(
			over.filter(({ local }) => local),
			days
		)
	};
}

/** What takes the most room, by application. The last row is all the others. */
export function roomByApp(backups: Backup[], most = 5) {
	const by = new Map<string, { app: Backup['app']; count: number; size: number }>();
	for (const one of backups.filter(isGood)) {
		const row = by.get(one.app.id) ?? { app: one.app, count: 0, size: 0 };
		by.set(one.app.id, { ...row, count: row.count + 1, size: row.size + sizeOf(one) });
	}
	const rows = [...by.values()].sort((a, b) => b.size - a.size);
	const shown = rows.slice(0, rows.length > most ? most - 1 : most);
	const rest = rows.slice(shown.length);
	const add = (list: typeof rows, what: 'count' | 'size') =>
		list.reduce((sum, row) => sum + row[what], 0);
	return {
		total: add(rows, 'size'),
		rows: shown,
		others: rest.length
			? { apps: rest.length, count: add(rest, 'count'), size: add(rest, 'size') }
			: undefined
	};
}

export type BackupFilters = { q: string; app: string; environment: string; state: string };
export const BACKUP_STATES = ['good', 'single', 'failed', 'busy'] as const;

/** Whether a backup is one of those that were asked for. */
export function fitsFilters(backup: Backup, { q, app, environment, state }: BackupFilters) {
	const wanted = q.trim().toLowerCase();
	const text = [backup.app.name, ...volumesIn(backup), backup.requested_by.email, backup.id].join(
		' '
	);
	const isInState: Record<string, boolean> = {
		good: isGood(backup),
		single: isGood(backup) && !(backup.local && backup.stored),
		failed: backup.status === 'failed' && !isCancelled(backup),
		busy: isBackupBusy(backup)
	};
	return (
		(!app || backup.app.id === app) &&
		(!environment || backup.environment === environment) &&
		(isInState[state] ?? true) &&
		(!wanted || text.toLowerCase().includes(wanted))
	);
}

/** The volumes it has, or was asked for. None means all of them. */
export const volumesIn = ({ result, volumes }: Backup) =>
	result?.volumes.map(({ key }) => key) ?? volumes;

export type StepState = 'done' | 'busy' | 'broken' | 'ahead';

const RESTORE_STEPS = ['checking', 'saving', 'stopping', 'replacing', 'starting'] as const;

/** The steps of a restore, in order, and how far it is. */
export function restoreSteps(restore: Restore) {
	const { status, step, snapshot_first } = restore;
	// What failed is the replacing. Putting back is what came after.
	const at = RESTORE_STEPS.indexOf(step === 'putting_back' ? 'replacing' : (step ?? 'checking'));
	return RESTORE_STEPS.map((name, index) => {
		const state: StepState =
			status === 'succeeded' || (index < at && status !== 'pending')
				? 'done'
				: status === 'pending' || index > at || isCancelled(restore)
					? 'ahead'
					: status === 'running'
						? 'busy'
						: 'broken';
		return { name, state };
	}).filter(({ name }) => name !== 'saving' || snapshot_first);
}

/** The restore to show above everything else: one on its way, or one that just ended. */
export function restoreToShow(restores: Restore[], now: number): Restore | undefined {
	const [newest] = restores;
	if (!newest || isCancelled(newest)) return restores.find(isBackupBusy);
	// It left something to do, whenever that was.
	if (isBackupBusy(newest) || newest.outcome === 'stopped') return newest;
	const ended = minutesSince(newest.finished_at ?? newest.requested_at, now);
	return ended < (newest.status === 'failed' ? DAY : 60) ? newest : undefined;
}
