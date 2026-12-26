import { describe, expect, it } from 'vitest';
import {
	domainStates,
	isSettled,
	isUnder,
	notReady,
	parseHostname,
	recordsFor,
	unicodeOf
} from './hostname';
import type { DomainStatus } from './app-queries';

describe('parseHostname', () => {
	it('normalizes valid hostnames', () => {
		expect(parseHostname('  Shop.Example.COM. ')).toEqual({ value: 'shop.example.com' });
		expect(parseHostname('bücher.example')).toEqual({ value: 'xn--bcher-kva.example' });
	});

	it('says what is wrong', () => {
		expect(parseHostname('')).toEqual({ error: 'required' });
		expect(parseHostname('https://shop.example.com')).toEqual({ error: 'notAName' });
		expect(parseHostname('shop.example.com/path')).toEqual({ error: 'notAName' });
		expect(parseHostname('shop.example.com:8080')).toEqual({ error: 'notAName' });
		expect(parseHostname('*.example.com')).toEqual({ error: 'wildcard' });
		expect(parseHostname('203.0.113.10')).toEqual({ error: 'ip' });
		expect(parseHostname('localhost')).toEqual({ error: 'invalid' });
		expect(parseHostname('-shop.example.com')).toEqual({ error: 'invalid' });
		expect(parseHostname('shop_1.example.com')).toEqual({ error: 'invalid' });
		expect(parseHostname('a'.repeat(64) + '.example.com')).toEqual({ error: 'invalid' });
	});
});

describe('helpers', () => {
	it('tells whether a hostname is under a host', () => {
		expect(isUnder('shop.apps.example.com', 'apps.example.com')).toBe(true);
		expect(isUnder('apps.example.com', 'apps.example.com')).toBe(true);
		expect(isUnder('shop.ps.example.com', 'apps.example.com')).toBe(false);
		expect(isUnder('shop.example.com', undefined)).toBe(false);
	});

	it('shows internationalized names', () => {
		expect(unicodeOf('xn--bcher-kva.example')).toBe('bücher.example');
		expect(unicodeOf('shop.example.com')).toBe('shop.example.com');
	});

	it('gives a CNAME for subdomains and addresses for bare domains', () => {
		expect(recordsFor('shop.example.com', 'shop.apps.example.net', ['203.0.113.10'])).toEqual([
			{ hostname: 'shop.example.com', type: 'CNAME', value: 'shop.apps.example.net' }
		]);
		expect(
			recordsFor('example.com', 'shop.apps.example.net', ['203.0.113.10', '2001:db8::10'])
		).toEqual([
			{ hostname: 'example.com', type: 'A', value: '203.0.113.10' },
			{ hostname: 'example.com', type: 'AAAA', value: '2001:db8::10' }
		]);
		expect(recordsFor('example.com', '', [])[0].value).toBe('');
	});

	it('says every state of a domain', () => {
		const base = {
			service: 'web',
			hostname: 'shop.example.com',
			unicode: 'shop.example.com',
			addresses: [],
			dns: 'points_here' as const,
			caa: 'caa_ok' as const
		};
		const states = (status: Parameters<typeof domainStates>[0], https = true) =>
			domainStates(status, https).map(({ key }) => key);

		expect(states(undefined)).toEqual(['unchecked']);
		expect(states({ ...base, certificate: 'certificate_ok' })).toEqual(['certificate_ok']);
		expect(states({ ...base, certificate: 'certificate_ok' }, false)).toEqual(['points_here']);
		expect(states({ ...base, certificate: 'default_certificate' })).toEqual([
			'points_here',
			'default_certificate'
		]);
		expect(states({ ...base, caa: 'caa_blocks' })).toEqual(['points_here', 'caa_blocks']);
		expect(states({ ...base, dns: 'behind_cloudflare' })).toEqual(['behind_cloudflare']);
		expect(states({ ...base, dns: 'behind_cloudflare', edge: 'unreachable' })).toEqual([
			'cloudflare_unreachable'
		]);
		expect(states({ ...base, dns: 'points_partly', certificate: 'certificate_ok' })).toEqual([
			'points_partly',
			'certificate_ok'
		]);
		expect(states({ ...base, http_port: 'closed', certificate: 'certificate_ok' })).toEqual([
			'port_closed',
			'certificate_ok'
		]);
		expect(states({ ...base, certificate: 'certificate_expiring' })).toEqual([
			'certificate_expiring'
		]);
		// One account may ask: only worth a word until it worked.
		expect(states({ ...base, caa_account: true, certificate: 'default_certificate' })).toEqual([
			'points_here',
			'caa_account',
			'default_certificate'
		]);
		expect(states({ ...base, caa_account: true, certificate: 'certificate_ok' })).toEqual([
			'certificate_ok'
		]);
		// No certificate was asked for before it is saved.
		expect(states({ ...base, service: '', certificate: 'default_certificate' })).toEqual([
			'points_here'
		]);
	});

	it('knows when to stop checking, and what is too early to save', () => {
		const status = (more: Partial<DomainStatus>): DomainStatus => ({
			service: '',
			hostname: 'shop.example.com',
			unicode: 'shop.example.com',
			addresses: [],
			dns: 'points_here',
			caa: 'caa_ok',
			...more
		});
		const check = (more: Partial<DomainStatus>, https = true) => ({
			https,
			expected: { host: '', addresses: [] },
			domains: [status(more)]
		});

		expect(isSettled(check({}))).toBe(true);
		expect(isSettled(check({ propagating: 60 }))).toBe(false);
		expect(isSettled(check({ dns: 'no_record' }))).toBe(false);
		expect(isSettled(check({ service: 'web', certificate: 'default_certificate' }))).toBe(false);
		expect(isSettled(check({ service: 'web', certificate: 'certificate_ok' }))).toBe(true);

		expect(notReady(check({}))).toEqual([]);
		expect(notReady(check({ dns: 'no_record' }))).toEqual(['shop.example.com']);
		expect(notReady(check({ http_port: 'closed' }))).toEqual(['shop.example.com']);
		// DNS didn't answer: nothing is known to be wrong.
		expect(notReady(check({ dns: 'unknown' }))).toEqual([]);
		// Already saved, or no certificate to ask for.
		expect(notReady(check({ service: 'web', dns: 'no_record' }))).toEqual([]);
		expect(notReady(check({ dns: 'no_record' }, false))).toEqual([]);
	});
});
