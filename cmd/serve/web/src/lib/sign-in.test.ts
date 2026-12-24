import { afterEach, expect, test, vi } from 'vitest';
import { signIn } from './sign-in';

const answer = (status: number, body: string) =>
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status })));
const invalid = (detail: object) =>
	answer(400, JSON.stringify({ code: 'validation_failed', detail }));
const attempt = () => signIn('admin@example.com', 'admin');

afterEach(() => vi.unstubAllGlobals());

test('a created session has no problems', async () => {
	answer(201, '{"id":"1"}');
	expect(await attempt()).toBeNull();
});

test('wrong credentials are one problem, not one per field', async () => {
	const code = 'invalid_email_or_password';
	invalid({ email: { code }, password: { code } });
	expect(await attempt()).toEqual({ form: 'credentials' });
});

test('each field keeps its own problem', async () => {
	invalid({ email: { code: 'invalid_email' }, password: { code: 'required' } });
	expect(await attempt()).toEqual({ email: 'email', password: 'password' });
	invalid({ password: { code: 'required' } });
	expect(await attempt()).toEqual({ password: 'password' });
});

test('a server error is not blamed on the reader or the network', async () => {
	answer(500, '{"code":"unexpected_error"}');
	expect(await attempt()).toEqual({ form: 'failed' });
});

test('no answer, from the server or from a proxy in front of it', async () => {
	answer(502, '<html>Bad Gateway</html>');
	expect(await attempt()).toEqual({ form: 'offline' });
	vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
	expect(await attempt()).toEqual({ form: 'offline' });
});

test('too many wrong passwords say how long to wait', async () => {
	const headers = { 'Retry-After': '42' };
	const body = '{"code":"too_many_attempts"}';
	vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status: 429, headers })));
	expect(await attempt()).toEqual({ wait: 42 });
});
