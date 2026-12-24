import { expect, test, type Page } from '@playwright/test';
import { openSignedIn, watchErrors } from './account';

/**
 * The queue. Real jobs are gone within a second here, so these answers are made up, in the shape
 * that the server gives. The first test is against the real server.
 */

const ago = (seconds: number) => new Date(Date.now() - seconds * 1000).toISOString();

const waiting = {
	id: 'job-waiting',
	resource_id: 'some-app',
	group: 'deployment.deployment.deploy.shop-production-some-app',
	message_name: 'deployment.command.deploy',
	message_data: '{"app_id":"some-app","deployment_number":4}',
	queued_at: ago(30),
	not_before: ago(30),
	policy: 1,
	retrieved: false
};
const failed = {
	...waiting,
	id: 'job-failed',
	message_name: 'deployment.command.cleanup_app',
	message_data: '{"app_id":"some-app","environment":"staging","api_token":"seen-by-nobody"}',
	error_code: 'no space left on device',
	policy: 4
};

async function withJobs(page: Page, jobs: object[]) {
	await page.route(/\/api\/v1\/jobs(\?|$)/, (route) => {
		const status = new URL(route.request().url()).searchParams.get('status');
		const data = jobs.filter((job) => !status || (status === 'failed') === 'error_code' in job);
		return route.fulfill({ json: { data, total: data.length } });
	});
}

test('an empty queue says so, and an unknown job is done', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/jobs/');
	await expect(page.getByRole('heading', { name: 'The queue is empty' })).toBeVisible();
	await page.goto('/jobs/no-such-job/');
	await expect(page.getByText('This job is done')).toBeVisible();
	expect(errors).toEqual([]);
});

test('a failed job says why, hides secrets, and can be cancelled', async ({ page }) => {
	const jobs: object[] = [failed, waiting];
	await openSignedIn(page, '/settings/');
	await withJobs(page, jobs);
	let cancelled = 0;
	await page.route('**/api/v1/jobs/job-failed', (route) => {
		cancelled += 1;
		jobs.shift();
		return route.fulfill({ status: 204 });
	});
	await page.goto('/jobs/job-failed/');
	const main = page.locator('main');
	await expect(main.getByRole('heading', { name: 'Why it failed' })).toBeVisible();
	await expect(main.getByText('no space left on device')).toBeVisible();
	await main.getByText('Technical details').click();
	await expect(main.getByText('"api_token": "***"')).toBeVisible();

	await main.getByRole('button', { name: 'Cancel job' }).click();
	await expect(main.getByRole('button', { name: 'Keep it' })).toBeFocused();
	await main.getByRole('button', { name: 'Cancel job' }).click();
	await expect(page).toHaveURL(/\/jobs\/$/);
	await expect(page.getByText(/left the queue\./)).toBeVisible();
	expect(cancelled).toBe(1);

	// This one must run: it can't be cancelled.
	await page.goto('/jobs/job-waiting/');
	await expect(main.getByRole('heading', { name: 'Rules' })).toBeVisible();
	await expect(main.getByRole('button', { name: 'Cancel job' })).toHaveCount(0);
});

test('paused, nothing moves until it goes on', async ({ page }) => {
	const jobs: object[] = [waiting];
	await openSignedIn(page, '/settings/');
	await withJobs(page, jobs);
	await page.goto('/jobs/');
	const list = page.getByRole('region', { name: 'Jobs', exact: true });
	const rows = list.getByRole('link').filter({ hasNotText: 'The queue' });
	await expect(rows).toHaveCount(1);

	await page.getByRole('button', { name: 'Pause' }).click();
	await expect(page.getByText('Paused. Nothing moves on this page.')).toBeVisible();
	jobs.push(failed);
	await page.waitForTimeout(6000);
	await expect(rows).toHaveCount(1);
	await page.getByRole('button', { name: 'Resume' }).click();
	await expect(rows).toHaveCount(2);
	// The sidebar says the same number at the same time.
	const jobsLink = page
		.getByRole('navigation', { name: 'Main' })
		.getByRole('link', { name: /^Jobs/ });
	await expect(jobsLink).toContainText('2', { timeout: 1000 });
});
