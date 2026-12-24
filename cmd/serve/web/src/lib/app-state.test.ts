import { describe, expect, test } from 'vitest';
import type { DeploymentDetail, Service } from './app-queries';
import { bareUrl, liveUrls, promotable, socketAddresses, stateOf, webServices } from './app-state';
import type { Deployment, Environment } from './queries';

const withServices = (services: Service[]) => ({ state: { services } }) as DeploymentDetail;

const entry = (router: string, port: number, url?: string, is_custom = false) => ({
	name: router,
	router,
	port,
	is_custom,
	url
});

const database = withServices([
	{
		name: 'postgres',
		image: 'postgres:18.7-alpine',
		entrypoints: [entry('tcp', 5432, 'tcp://docker.localhost:32768', true)]
	}
]);
const site = withServices([
	{ name: 'worker', image: 'worker', entrypoints: [] },
	{ name: 'web', image: 'nginx', entrypoints: [entry('http', 80, 'http://shop.x')] }
]);

describe('addresses', () => {
	test('of a database, from outside and from the other applications', () => {
		expect(socketAddresses(database, 'db', 'production')).toEqual([
			{ service: 'postgres', outside: 'tcp://docker.localhost:32768', inside: 'postgres.db:5432' }
		]);
		expect(socketAddresses(database, 'db', 'staging')[0].inside).toBe('postgres.db-staging:5432');
		expect(socketAddresses(site, 'shop', 'production')).toEqual([]);
		expect(socketAddresses(undefined, 'shop', 'production')).toEqual([]);
	});

	test('to open in a browser', () => {
		expect(liveUrls(database)).toEqual([]);
		expect(liveUrls(site)).toEqual(['http://shop.x']);
		expect(
			liveUrls(
				withServices([
					{ name: 'web', image: 'nginx', entrypoints: [], urls: ['https://a.org', 'http://shop.x'] }
				])
			)
		).toEqual(['https://a.org', 'http://shop.x']);
		expect(bareUrl('https://a.org/')).toBe('a.org');
	});

	test('only web services can have domains', () => {
		expect(webServices(site)).toEqual(['web']);
		expect(webServices(database)).toEqual([]);
	});
});

const deployment = (deployment_number: number, environment: Environment, status: number) =>
	({ deployment_number, environment, state: { status } }) as Deployment;

describe('what an environment runs', () => {
	test('is the last one that worked', () => {
		const state = stateOf(
			[deployment(4, 'production', 2), deployment(3, 'staging', 3), deployment(2, 'production', 3)],
			'production'
		);
		expect(state.last?.deployment_number).toBe(4);
		expect(state.live?.deployment_number).toBe(2);
	});

	test('can be promoted when staging is ahead', () => {
		const production = deployment(2, 'production', 3);
		expect(promotable([deployment(3, 'staging', 3), production])?.deployment_number).toBe(3);
		expect(promotable([deployment(3, 'staging', 2), production])).toBeUndefined();
		expect(promotable([deployment(3, 'production', 3), deployment(2, 'staging', 3)])).toBe(
			undefined
		);
	});
});
