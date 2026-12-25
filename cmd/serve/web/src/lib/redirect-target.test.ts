import { expect, test } from 'vitest';
import { redirectTarget } from './redirect-target';

const origin = 'https://checkship.example.com';
const target = (redirectTo: string) =>
	redirectTarget({ search: `?redirectTo=${encodeURIComponent(redirectTo)}`, origin });

test('returns to the page that asked for sign-in', () => {
	expect(target('/apps/1/?tab=logs#end')).toBe(`${origin}/apps/1/?tab=logs#end`);
	expect(redirectTarget({ search: '', origin })).toBe(`${origin}/`);
});

test.each([
	'https://evil.example/',
	'//evil.example/',
	'/\\evil.example/',
	'\t//evil.example/',
	'javascript:alert(1)',
	'data:text/html,hello',
	'http://checkship.example.com/',
	'https://['
])('never leaves the site: %s', (address) => {
	expect(target(address)).toBe(`${origin}/`);
});

test('keeps a path that looks like another site on this one', () => {
	expect(new URL(target('/.//evil.example/')).origin).toBe(origin);
});
