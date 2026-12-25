import { describe, expect, test } from 'vitest';
import { formatRate, formatSeconds } from './dashboard';

describe('formatting', () => {
	test('durations', () => {
		expect(formatSeconds(null)).toBe('—');
		expect(formatSeconds(48.4)).toBe('48 s');
		expect(formatSeconds(72)).toBe('1 m 12 s');
		expect(formatSeconds(14 * 60)).toBe('14 min');
		expect(formatSeconds(125 * 60)).toBe('2 h 5 min');
		expect(formatSeconds(76 * 3600)).toBe('3 d 4 h');
	});

	test('rates', () => {
		expect(formatRate(0.934)).toBe('93.4');
		expect(formatRate(1)).toBe('100');
		expect(formatRate(null)).toBe('—');
	});
});
