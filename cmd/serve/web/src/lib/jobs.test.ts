import { expect, test } from 'vitest';
import { hasRule, jobsAhead, jobState, jobSubject, prettyData, secondsBetween } from './jobs';
import type { App, Job } from './queries';

const APP = '2xZkQp9aBcDeFgHiJkLmNoPqRsT';

const job = (changes: Partial<Job> = {}): Job => ({
	id: 'j1',
	resource_id: APP,
	group: `deployment.deployment.deploy.storefront-production-${APP.toLowerCase()}`,
	message_name: 'deployment.command.deploy',
	message_data: JSON.stringify({ app_id: APP, deployment_number: 12 }),
	queued_at: '2026-12-24T10:00:00Z',
	not_before: '2026-12-24T10:00:00Z',
	policy: 1 | 4,
	retrieved: false,
	...changes
});

const apps: App[] = [
	{
		id: APP,
		name: 'storefront',
		latest_deployments: {},
		production_target: { id: 't-production', name: 'one' },
		staging_target: { id: 't-staging', name: 'two' },
		created_at: '2026-01-01T00:00:00Z',
		created_by: { id: 'u', email: 'you@example.com' }
	}
];

test('a deployment knows its application, environment and target', () => {
	expect(jobSubject(job(), apps)).toEqual({
		kind: 'deploy',
		app: APP,
		number: 12,
		environment: 'production',
		target: 't-production'
	});
});

test('a backup only has its group to tell the application', () => {
	const backup = job({
		message_name: 'deployment.command.backup_volumes',
		message_data: JSON.stringify({ id: 'b1' }),
		group: `deployment.deployment.deploy.storefront-staging-${APP.toLowerCase()}`
	});
	expect(jobSubject(backup, apps)).toMatchObject({
		kind: 'backup_volumes',
		app: APP,
		environment: 'staging',
		target: 't-staging'
	});
});

test('a target job is about its own ID, a cleanup about the target in its data', () => {
	const setup = job({
		message_name: 'deployment.command.configure_target',
		message_data: JSON.stringify({ id: 't1' }),
		group: 'deployment.target.configure.t1'
	});
	expect(jobSubject(setup, apps)).toEqual({ kind: 'configure_target', target: 't1' });

	const cleanup = job({
		message_name: 'deployment.command.cleanup_app',
		message_data: JSON.stringify({ app_id: APP, target_id: 't9', environment: 'staging' })
	});
	expect(jobSubject(cleanup, apps)).toMatchObject({ target: 't9', environment: 'staging' });
});

test('an unknown job with damaged data still has a kind', () => {
	const unknown = job({ message_name: 'something.new', message_data: '{', group: 'x' });
	expect(jobSubject(unknown, apps)).toEqual({ kind: 'other' });
});

test('the state is running, failed or waiting', () => {
	expect(jobState(job({ retrieved: true, error_code: 'old' }))).toBe('running');
	expect(jobState(job({ error_code: 'boom' }))).toBe('failed');
	expect(jobState(job())).toBe('waiting');
});

test('a job waits for the one that runs in its group', () => {
	const running = job({ id: 'j0', retrieved: true });
	expect(jobsAhead(job(), [running, job()])).toEqual([running]);
	expect(jobsAhead(job(), [{ ...running, group: 'other' }, job()])).toEqual([]);
});

test('and for the ones that wait there since before', () => {
	const at = (id: string, time: string, changes: Partial<Job> = {}) =>
		job({ id, queued_at: `2026-12-24T${time}Z`, ...changes });
	const running = at('a', '09:59:58', { retrieved: true });
	const list = [at('d', '10:00:01'), at('c', '09:59:59.5'), at('b', '09:59:59'), running, job()];
	expect(jobsAhead(job(), list).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
	expect(jobsAhead(running, list)).toEqual([]);

	const failed = at('b', '09:59:59', { error_code: 'boom' });
	expect(jobsAhead(job(), [failed])).toEqual([failed]);
	expect(jobsAhead(job(), [{ ...failed, policy: 4 }])).toEqual([]);
});

test('only a job with that rule waits for earlier ones on its resource', () => {
	const earlier = job({ id: 'j0', group: 'other', queued_at: '2026-12-24T09:00:00Z' });
	const later = { ...earlier, queued_at: '2026-12-24T11:00:00Z' };
	expect(jobsAhead(job({ policy: 2 }), [earlier])).toEqual([earlier]);
	expect(jobsAhead(job({ policy: 2 }), [later])).toEqual([]);
	expect(jobsAhead(job({ policy: 1 }), [earlier])).toEqual([]);
});

test('rules are bits', () => {
	expect(hasRule(job(), 'cancellable')).toBe(true);
	expect(hasRule(job(), 'waits')).toBe(false);
});

test('seconds are never negative', () => {
	expect(secondsBetween('2026-12-24T10:00:00Z', '2026-12-24T10:00:14.2Z')).toBe(15);
	expect(secondsBetween('2026-12-24T10:00:05Z', '2026-12-24T10:00:00Z')).toBe(0);
});

test('the data is shown without the keys of the backup storage', () => {
	const shown = prettyData(
		JSON.stringify({ previous_access: { bucket: 'b', access_key: 'AK1', secret_key: 'SK1' } })
	);
	expect(shown).toContain('"bucket": "b"');
	expect(shown).not.toMatch(/AK1|SK1/);
	expect(prettyData('not json')).toBe('not json');
});
