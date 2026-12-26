import { describe, expect, test } from 'vitest';
import { domainProblem, filled, refusedDomains, serviceProblem, webAddress } from './domains';

const domains = { web: ['shop.example.com'], 'api.v2': ['a.example.com', 'b.example.com'] };

describe('domains', () => {
	test('are checked before they are sent', () => {
		const problem = (typed: string) => domainProblem(typed, 'web', domains, 'apps.example.net');
		expect(problem('www.example.com')).toBeUndefined();
		expect(problem('')).toBe('required');
		expect(problem('https://www.example.com')).toBe('notAName');
		expect(problem('Shop.Example.com')).toBe('twice');
		expect(problem('shop.apps.example.net')).toBe('ofTarget');
		const others = { web: ['staging.example.com'] };
		expect(domainProblem('staging.example.com', 'web', domains, undefined, others)).toBe(
			'elsewhere'
		);
	});

	test('have a limit for a service and for an environment', () => {
		const names = (count: number, service: string) =>
			Array.from({ length: count }, (_, index) => `${service}${index}.example.com`);
		const check = (lists: Record<string, string[]>) =>
			domainProblem('new.example.com', 'web', lists, undefined);
		expect(check({ web: names(19, 'w') })).toBeUndefined();
		expect(check({ web: names(20, 'w') })).toBe('tooMany');
		expect(check({ a: names(20, 'a'), b: names(20, 'b'), c: names(10, 'c') })).toBe('tooMany');
	});

	test('that the server refused are found by their place', () => {
		const field = 'production.domains.api.v2.1';
		const refused = refusedDomains(
			{
				fields: {
					[field]: 'domain_already_used',
					'production.domains': 'custom_domains_need_automatic_proxy',
					'staging.target': 'required'
				},
				detail: {
					[field]: { code: 'domain_already_used', detail: { app: 'blog' } },
					'production.domains': { code: 'custom_domains_need_automatic_proxy' }
				}
			},
			'production',
			domains
		);
		expect(refused).toEqual({
			'b.example.com': { problem: 'used', app: 'blog' },
			'': { problem: 'needsProxy', app: undefined }
		});
	});

	test('that both environments have are found from either side', () => {
		const field = 'staging.domains.api.v2.1';
		const error = { fields: { [field]: 'domain_duplicated' }, detail: { [field]: {} } };
		const other = { web: ['b.example.com'] };
		const found = { 'b.example.com': { problem: 'elsewhere' } };
		expect(refusedDomains(error, 'staging', domains, other)).toEqual(found);
		expect(refusedDomains(error, 'production', other, domains)).toEqual(found);
		expect(refusedDomains(error, 'production', { web: ['c.example.com'] }, domains)).toEqual({});
	});

	test('are only sent for services that have some', () => {
		expect(filled({ web: [], api: ['a.example.com'] })).toEqual({ api: ['a.example.com'] });
	});
});

describe('a service', () => {
	test('is named as in a compose file', () => {
		expect(serviceProblem('admin', ['web'])).toBeUndefined();
		expect(serviceProblem('', [])).toBe('noService');
		expect(serviceProblem('my admin', [])).toBe('badService');
		expect(serviceProblem('web', ['web'])).toBe('listed');
	});

	test('has a port and an address of its own', () => {
		const entry = { name: 'http', router: 'http', port: 80, is_custom: false } as const;
		const service = { name: 'web', image: 'nginx', entrypoints: [entry] };
		expect(webAddress(service)).toEqual({ port: 80, host: undefined });
		const urls = ['https://shop.example.com', 'https://shop.apps.example.net'];
		expect(webAddress({ ...service, urls }).host).toBe('shop.apps.example.net');
	});
});
