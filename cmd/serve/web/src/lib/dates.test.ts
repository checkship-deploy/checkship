import { expect, test } from 'vitest';
import { formatDate } from './dates';

const now = Date.parse('2026-12-24T12:00:00Z');

test.each([
	['2026-12-24T12:00:05Z', 'now'],
	['2026-12-24T11:59:20Z', 'now'],
	['2026-12-24T11:58:00Z', '2 minutes ago'],
	['2026-12-24T09:30:00Z', '2 hours ago'],
	['2026-12-23T11:00:00Z', 'yesterday'],
	['2026-11-24T12:00:00Z', '30 days ago']
])('%s is %s', (value, expected) => {
	expect(formatDate(value, 'en', 'relative', now)).toBe(expected);
});

test('the exact date has the time', () => {
	expect(formatDate('2026-12-24T12:00:00Z', 'en', 'exact')).toMatch(/Dec 24, 2026.*\d:00/);
});
