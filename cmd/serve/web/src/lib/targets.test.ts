import { describe, expect, test } from 'vitest';
import type { App, Target } from './queries';
import {
	addressFrom,
	betterAddress,
	checkTarget,
	connection,
	dockerOf,
	parseAddress,
	readyMade,
	refusedFields,
	setupProblem,
	suggestAddress,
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

test.each([
	['localhost', 'http://docker.localhost'],
	['127.0.0.1', 'http://docker.localhost'],
	[' 203.0.113.7 ', 'http://203.0.113.7.sslip.io'],
	['checkship.example.com', null],
	['', null]
])('without a domain, a server at %s', (server, address) => {
	expect(suggestAddress(server)).toBe(address);
});

test('a root address that needs no DNS', () => {
	expect(readyMade('http://203.0.113.7.sslip.io')).toBe('sslip');
	expect(readyMade('http://docker.localhost:8090')).toBe('localhost');
	expect(readyMade('https://apps.example.com')).toBeNull();
	expect(readyMade(null)).toBeNull();
});

test.each([
	['panel.example.com', 'http://example.com'],
	['Checkship.Apps.Example.com.', 'http://apps.example.com'],
	['example.com', 'http://example.com'],
	['panel.example.co.uk', 'http://example.co.uk'],
	['example.co.uk', 'http://example.co.uk'],
	['203.0.113.7', 'http://203.0.113.7.sslip.io'],
	['203.0.113.7.sslip.io', 'http://203.0.113.7.sslip.io'],
	['localhost', 'http://docker.localhost'],
	['some-words.trycloudflare.com', null],
	['server.tailnet.ts.net', null],
	['nas.local', null],
	['server', null],
	['[::1]', null]
])('checkship opened at %s', (opened, address) => {
	expect(addressFrom(opened)).toBe(address);
});

describe('an address that does not fit where checkship is opened', () => {
	const local = (url: string | null) => target({ url, provider: { kind: 'docker', data: {} } });

	test('one that opens on the server only', () => {
		const here = local('http://docker.localhost:8090');
		expect(betterAddress(here, 'panel.example.com')).toBe('http://example.com');
		expect(betterAddress(here, '203.0.113.7')).toBe('http://203.0.113.7.sslip.io');
		expect(betterAddress(here, '192.168.1.2')).toBe('http://192.168.1.2.sslip.io');
		for (const opened of ['localhost', '127.0.0.1', 'checkship.docker.localhost', 'server', '']) {
			expect(betterAddress(here, opened)).toBeNull();
		}
	});

	test('one made from an IP address that is private or was replaced', () => {
		const inside = local('http://10.0.0.5.sslip.io');
		expect(betterAddress(inside, '203.0.113.7')).toBe('http://203.0.113.7.sslip.io');
		expect(betterAddress(inside, 'panel.example.com')).toBe('http://example.com');
		// Through a VPN: that says nothing of what visitors use.
		expect(betterAddress(inside, '100.101.1.2')).toBeNull();
		const outside = local('http://203.0.113.7.sslip.io');
		expect(betterAddress(outside, '203.0.113.8')).toBe('http://203.0.113.8.sslip.io');
		expect(betterAddress(outside, '203.0.113.7')).toBeNull();
		expect(betterAddress(outside, 'panel.example.com')).toBeNull();
	});

	test('never one that was chosen, nor one of another server', () => {
		expect(betterAddress(local('https://apps.example.com'), 'panel.example.net')).toBeNull();
		expect(betterAddress(local(null), 'panel.example.com')).toBeNull();
		expect(betterAddress(target({ url: 'http://docker.localhost' }), '203.0.113.7')).toBeNull();
		expect(betterAddress(undefined, '203.0.113.7')).toBeNull();
	});
});

test.each([
	['Bind for 0.0.0.0:80 failed: port is already allocated', { kind: 'port', port: '80' }],
	[
		'failed to bind host port for 0.0.0.0:443:172.18.0.2:443/tcp: address already in use',
		{ kind: 'port', port: '443' }
	],
	['listen tcp6 [::]:80: bind: address already in use', { kind: 'port', port: '80' }],
	['toomanyrequests: You have reached your pull rate limit', { kind: 'download' }],
	['Cannot connect to the Docker daemon', { kind: 'other' }],
	[null, { kind: 'other' }]
])('a setup that failed with %s', (error, problem) => {
	expect(setupProblem(error)).toEqual(problem);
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
	[{ url: 'http://203.0.113.7:8090' }, { url: 'ipUrl' }],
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
