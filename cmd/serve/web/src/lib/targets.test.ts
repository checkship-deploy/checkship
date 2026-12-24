import { expect, test } from 'vitest';
import type { App, Target } from './queries';
import {
	checkTarget,
	connection,
	dockerOf,
	parseAddress,
	refusedFields,
	targetState,
	usesOf,
	type Draft
} from './targets';

const target = (changes: Partial<Target> = {}): Target => ({
	id: 't1',
	name: 'eu',
	url: 'https://eu.example.com',
	provider: { kind: 'docker', data: { host: 'eu.example.com' } },
	state: { status: 2 },
	...changes
});
const draft = (changes: Partial<Draft> = {}): Draft => ({
	kind: 'ssh',
	host: 'new.example.com',
	user: 'docker',
	port: '22',
	key: '',
	proxy: 'checkship',
	url: 'https://new.example.com',
	name: 'new',
	...changes
});
const ALL = ['host', 'user', 'port', 'key', 'url', 'name'] as const;
const check = (changes: Partial<Draft>) => checkTarget(draft(changes), [...ALL], [target()]);

test('the state of a target', () => {
	expect(targetState(target())).toBe('ready');
	expect(targetState(target({ state: { status: 1 } }))).toBe('failed');
	expect(targetState(target({ state: { status: 0 } }))).toBe('configuring');
	expect(targetState(target({ cleanup_requested_at: '2026-12-24T10:00:00Z' }))).toBe('deleting');
});

test('a connection shows what the server uses when nothing was chosen', () => {
	expect(connection(target())).toEqual({ host: 'eu.example.com', user: 'docker', port: 22 });
	expect(connection(target({ provider: { kind: 'docker', data: {} } }))).toBeNull();
});

test('the applications of a target, with the environments that are there', () => {
	const app = (id: string, production: string, staging: string): App => ({
		id,
		name: id,
		latest_deployments: {},
		production_target: { id: production, name: production },
		staging_target: { id: staging, name: staging },
		created_at: '2026-01-01T00:00:00Z',
		created_by: { id: 'u', email: 'you@example.com' }
	});
	const uses = usesOf([app('a', 't1', 't1'), app('b', 't2', 't1'), app('c', 't2', 't2')], 't1');
	expect(uses.map(({ app, environments }) => [app.id, environments])).toEqual([
		['a', ['production', 'staging']],
		['b', ['staging']]
	]);
});

test.each([
	['https://apps.example.com', 'apps.example.com'],
	['http://localhost', 'localhost'],
	[' https://a.example.com/x ', 'a.example.com'],
	['apps.example.com', undefined],
	['ftp://example.com', undefined],
	['https://', undefined]
])('the address %s', (typed, host) => {
	expect(parseAddress(typed)?.host).toBe(host);
});

test('a complete form has no problems', () => {
	expect(check({})).toEqual({});
	expect(check({ kind: 'local', host: '', proxy: 'own', url: '' })).toEqual({});
});

test.each([
	[{ host: ' ' }, { host: 'noHost' }],
	[{ host: 'https://new.example.com' }, { host: 'badHost' }],
	[{ host: 'eu.example.com' }, { host: 'knownHost' }],
	[{ user: '' }, { user: 'noUser' }],
	[{ port: '0' }, { port: 'badPort' }],
	[{ port: '22x' }, { port: 'badPort' }],
	[{ port: '65536' }, { port: 'badPort' }],
	[{ key: 'ssh-ed25519 AAAA' }, { key: 'badKey' }],
	[{ url: 'new' }, { url: 'badUrl' }],
	[{ url: 'https://eu.example.com/' }, { url: 'knownUrl' }],
	[{ name: '' }, { name: 'noName' }]
])('%o is refused', (changes, problems) => {
	expect(check(changes)).toEqual(problems);
});

test('what the server refuses lands on the right field', () => {
	expect(refusedFields({ docker: 'config_already_taken', url: 'url_already_taken' })).toEqual({
		host: 'knownHost',
		url: 'knownUrl'
	});
	expect(refusedFields({ 'docker.private_key': 'invalid_ssh_key', else: 'x' })).toEqual({
		key: 'badKey'
	});
});

test('an empty key keeps the saved one, and this machine needs nothing', () => {
	expect(dockerOf(draft())).toEqual({ host: 'new.example.com', user: 'docker', port: 22 });
	expect(dockerOf(draft({ key: ' KEY ' })).private_key).toBe('KEY\n');
	expect(dockerOf(draft({ kind: 'local' }))).toEqual({});
});
