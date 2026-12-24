import { describe, expect, it } from 'vitest';
import {
	firstTarget,
	nameProblem,
	namesOn,
	repositoryProblem,
	takenIn,
	usableTargets
} from './app-form';
import type { App, Target } from './queries';

const app = (name: string, production: string, staging: string): App => ({
	id: name,
	name,
	latest_deployments: {},
	production_target: { id: production, name: production },
	staging_target: { id: staging, name: staging },
	created_at: '2026-01-01T00:00:00Z',
	created_by: { id: 'u', email: 'you@example.com' }
});

const target = (id: string, status: number, isDeleting = false): Target => ({
	id,
	name: id,
	provider: { kind: 'docker', data: {} },
	state: { status },
	cleanup_requested_at: isDeleting ? '2026-01-01T00:00:00Z' : undefined
});

describe('nameProblem', () => {
	it.each([
		['', 'noName'],
		['Storefront', 'badName'],
		['my app', 'badName'],
		['shop-staging', 'staging'],
		['shop_2-eu', undefined]
	])('%s: %s', (name, problem) => expect(nameProblem(name)).toBe(problem));
});

describe('repositoryProblem', () => {
	it.each([
		[' ', 'noRepository'],
		['github.com/you/project', 'badRepository'],
		['git@github.com:you/project.git', 'badRepository'],
		['https://github.com/you/project.git', undefined],
		['ssh://git@example.com/project.git', undefined]
	])('%s: %s', (address, problem) => expect(repositoryProblem(address)).toBe(problem));
});

describe('names on targets', () => {
	const apps = [app('shop', 'one', 'two')];

	it('counts both environments of a target', () => {
		expect(namesOn(apps, 'two')).toEqual(['shop']);
		expect(namesOn(apps, 'three')).toEqual([]);
	});

	it('refuses a name only in the same environment, as the server does', () => {
		expect(takenIn(apps, 'shop', { production: 'one', staging: 'three' })).toBe('production');
		expect(takenIn(apps, 'shop', { production: 'two', staging: 'one' })).toBeUndefined();
		expect(takenIn(apps, 'other', { production: 'one', staging: 'two' })).toBeUndefined();
	});
});

describe('targets to choose from', () => {
	it('leaves out one that is being deleted, and starts with a ready one', () => {
		const targets = usableTargets([target('gone', 2, true), target('new', 0), target('good', 2)]);
		expect(targets.map(({ id }) => id)).toEqual(['new', 'good']);
		expect(firstTarget(targets)).toBe('good');
		expect(firstTarget([])).toBe('');
	});
});
