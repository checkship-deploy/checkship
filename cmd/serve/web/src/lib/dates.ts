import type { Preferences } from './preferences';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
	['day', 86_400_000],
	['hour', 3_600_000],
	['minute', 60_000]
];

export function formatDate(
	value: string,
	locale: string,
	style: Preferences['dates'],
	now = Date.now()
) {
	const time = new Date(value).getTime();
	if (style === 'exact') {
		return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
			time
		);
	}
	// Never in the future: the clock of the server can be a little ahead.
	const age = Math.max(0, now - time);
	const [unit, length] = UNITS.find(([, length]) => age >= length) ?? ['second', Infinity];
	return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
		-Math.floor(age / length),
		unit
	);
}

/** 26 Mar 2027 */
export const formatDay = (value: string, locale: string) =>
	new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(value));

/** 48 s, 1 min 12 s, 2 h 5 min. Rough keeps only the first part. */
export function formatDuration(seconds: number, isRough = false) {
	const total = Math.max(0, Math.round(seconds));
	const [hours, minutes] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60)];
	const parts: [number, string][] = hours
		? [
				[hours, 'h'],
				[minutes, 'min']
			]
		: minutes
			? [
					[minutes, 'min'],
					[total % 60, 's']
				]
			: [[total, 's']];
	return parts
		.slice(0, isRough ? 1 : 2)
		.filter(([value], index) => index === 0 || value > 0)
		.map((part) => part.join(' '))
		.join(' ');
}
