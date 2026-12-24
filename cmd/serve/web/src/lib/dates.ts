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
