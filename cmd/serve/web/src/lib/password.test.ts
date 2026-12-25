import { describe, expect, it } from 'vitest';
import { passwordProblem } from './password';

describe('passwordProblem', () => {
	const now = { current: 'four quiet river stones', email: 'john.the.admin@doe.com' };

	it.each([
		['', 'empty'],
		['a'.repeat(14), 'short'],
		['é'.repeat(14), 'short'],
		['a'.repeat(15), null],
		['a'.repeat(72), null],
		['a'.repeat(73), 'long'],
		['é'.repeat(37), 'long'],
		['four quiet river stones', 'current'],
		['John.The.Admin@doe.com', 'email']
	])('%s: %s', (password, problem) => {
		expect(passwordProblem(password, now)).toBe(problem);
	});
});
