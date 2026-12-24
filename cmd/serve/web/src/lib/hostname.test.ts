import { describe, expect, it } from 'vitest';
import { domainStates, isUnder, parseHostname, recordsFor, unicodeOf } from './hostname';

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
	});
});
