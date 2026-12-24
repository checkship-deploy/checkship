import { expect, test } from 'vitest';
import { checkRegistry, refusedRegistry, type RegistryDraft } from '@/components/registries/form';
import { registryKind } from './registries';
import { en } from './texts/en';

const words = en.registries.problems;
const FIELDS = ['name', 'url', 'user', 'token'] as const;
const draft = (changes: Partial<RegistryDraft> = {}): RegistryDraft => ({
	name: 'Office',
	url: 'https://registry.example.com',
	hasSignIn: true,
	user: 'ci',
	token: 'typed',
	...changes
});
const others = [{ id: 'r1', name: 'GitHub', url: 'https://ghcr.io' }];
const check = (changes: Partial<RegistryDraft>, hasToken = false) =>
	checkRegistry(draft(changes), [...FIELDS], others, words, hasToken);

test.each([
	['https://index.docker.io/v1/', 'docker'],
	['https://ghcr.io', 'github'],
	['https://registry.gitlab.com', 'gitlab'],
	['https://quay.io', 'quay'],
	['https://ghcr.io.example.com', 'other'],
	['nonsense', 'other']
])('%s is %s', (url, kind) => {
	expect(registryKind(url)).toBe(kind);
});

test('what has to change before it is sent', () => {
	expect(check({})).toEqual({});
	expect(check({ name: ' ', url: 'x' })).toEqual({ name: words.noName, url: words.badUrl });
	expect(check({ url: 'https://ghcr.io/' })).toEqual({ url: words.knownUrl });
	expect(check({ user: '', token: '' })).toEqual({ user: words.noUser, token: words.noToken });
	expect(check({ token: '' }, true)).toEqual({});
	expect(check({ hasSignIn: false, user: '', token: '' })).toEqual({});
});

test('what the server refused', () => {
	expect(refusedRegistry({ url: 'url_already_taken' }, words)).toEqual({ url: words.knownUrl });
	expect(refusedRegistry({ 'credentials.password': 'required' }, words)).toEqual({
		token: words.noToken
	});
	expect(refusedRegistry({}, words)).toEqual({});
});
