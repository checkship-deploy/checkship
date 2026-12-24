import { expect, test, type Page } from '@playwright/test';

/**
 * The pages that are still in Svelte, against the real Go API. Creates its own target and
 * application, so it runs on its own. Screenshots go to each test's output folder (test-results/)
 * for review.
 */

const ADMIN = { email: 'admin@example.com', password: 'admin' };

const COMPOSE = `# e2e
services:
  app:
    image: nginx:1.27-alpine
    ports:
      - "8080:80"
`;

async function signIn(page: Page, path = '/') {
	await page.goto(`/signin/?redirectTo=${encodeURIComponent(path)}`);
	await page.getByLabel('Email').fill(ADMIN.email);
	await page.getByLabel('Password', { exact: true }).fill(ADMIN.password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}$`));
}

async function shot(page: Page, name: string) {
	await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}

/**
 * A target and an application of our own. The target is a remote one (its configuration fails
 * here, which doesn't matter): only one target may use the local Docker engine, and shell.test.ts
 * creates that one.
 */
async function fixtures(page: Page) {
	const targets = await (await page.request.get('/api/v1/targets')).json();
	let target = targets.find((t: { name: string }) => t.name === 'pages-target')?.id;
	if (!target) {
		const created = await page.request.post('/api/v1/targets', {
			data: { name: 'pages-target', docker: { host: 'pages.e2e.invalid', user: 'e2e' } }
		});
		expect(created.ok()).toBe(true);
		target = (await created.json()).id;
	}

	const apps = await (await page.request.get('/api/v1/apps')).json();
	let app = apps.find((a: { name: string }) => a.name === 'pages-app')?.id;
	if (!app) {
		const created = await page.request.post('/api/v1/apps', {
			data: { name: 'pages-app', production: { target }, staging: { target } }
		});
		expect(created.ok()).toBe(true);
		app = (await created.json()).id;
	}
	return { target, app };
}

function watchErrors(page: Page) {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
			errors.push(message.text());
		}
	});
	return errors;
}

test.describe('desktop', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('overview: bento tiles, filters, live activity and paging', async ({ page, request }) => {
		const errors = watchErrors(page);
		await signIn(page);
		const { app } = await fixtures(page);

		// The API is session-only: the CI key is refused, and bad values fall back.
		const key = (await (await page.request.get('/api/v1/profile')).json()).api_key as string;
		const withKey = await request.get('/api/v1/dashboard/summary', {
			headers: { Authorization: `Bearer ${key}` }
		});
		expect(withKey.status()).toBe(401);
		const fallback = await page.request.get('/api/v1/dashboard/summary?range=365&tz=99999');
		expect((await fallback.json()).days).toBe(30);
		expect(fallback.headers()['cache-control']).toBe('private, no-store');
		expect((await page.request.get('/api/v1/dashboard/activity?cursor=bad')).status()).toBe(400);

		// The charts need a deployment that has ended: without one they are empty states.
		const first = await page.request.post(`/api/v1/apps/${app}/deployments`, {
			data: { environment: 'production', raw: COMPOSE }
		});
		expect(first.ok()).toBe(true);
		await expect
			.poll(
				async () => {
					const { deployment_number: number } = await first.json();
					const url = `/api/v1/apps/${app}/deployments/${number}`;
					return (await (await page.request.get(url)).json()).state.finished_at;
				},
				{ timeout: 30_000 }
			)
			.toBeTruthy();

		await page.goto('/');
		await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
		// The key figures are one strip (a region), not four cards; each figure is a named group
		// whose comparison is written in words (DESIGN.md §11.10 Figures).
		const strip = page.getByRole('region', { name: /Key figures, last 30 days/ });
		for (const title of ['Deployments', 'Success rate', 'Median deploy time', 'Time to recover']) {
			await expect(strip.getByRole('group', { name: title })).toBeVisible();
		}
		await expect(strip.getByText(/previous 30 days|No failure to recover/).first()).toBeVisible();

		// The two charts sit side by side; each is one tab stop read with the arrow keys, with its
		// numbers in a hidden table, drawn by checkship (no chart library).
		const deploys = page.getByRole('group', { name: /^Deployments per day for the last 30 days/ });
		const time = page.getByRole('group', { name: /^Deploy time per day for the last 30 days/ });
		await expect(deploys).toBeVisible();
		await expect(time).toBeVisible();
		const [left, right] = [await deploys.boundingBox(), await time.boundingBox()];
		expect(right!.x).toBeGreaterThan(left!.x + left!.width);
		expect(Math.abs(right!.y - left!.y)).toBeLessThan(40);
		await deploys.focus();
		await page.keyboard.press('ArrowLeft');
		await expect(deploys.getByRole('status')).toContainText('Total');
		await expect(page.locator('.sr-only caption', { hasText: 'Deployments per day' })).toHaveCount(
			1
		);
		await expect(page.locator('.layerchart, [data-chart]')).toHaveCount(0);
		await expect(page.getByRole('img', { name: /last 13 weeks\. Current run/ })).toBeVisible();
		await expect(page.getByText('Live', { exact: true }).first()).toBeVisible();

		// Changing the period asks the server for it.
		const summary = page.waitForRequest(
			(r) => r.url().includes('/dashboard/summary?') && r.url().includes('range=7')
		);
		await page
			.getByRole('radiogroup', { name: 'Period' })
			.getByRole('radio', { name: '7 days' })
			.click();
		await summary;

		// A deployment queued elsewhere shows up without reloading the page.
		const activity = page.getByRole('region', { name: 'Activity' });
		const queued = await page.request.post(`/api/v1/apps/${app}/deployments`, {
			data: { environment: 'production', raw: COMPOSE }
		});
		expect(queued.ok()).toBe(true);
		const { deployment_number: number } = await queued.json();
		// Rows are grouped by day; each row's link names everything it shows.
		await expect(
			activity.getByRole('link', { name: new RegExp(`^pages-app, Deployment ${number},`) })
		).toBeVisible({ timeout: 10_000 });
		await expect(activity.getByRole('heading', { level: 3, name: /^Today/ })).toBeVisible();

		// Load more appends older rows without repeating any.
		const loadMore = activity.getByRole('button', { name: 'Load more' });
		if (await loadMore.isVisible()) {
			await loadMore.click();
			await expect(loadMore).toBeEnabled();
			const names = await activity.getByRole('link').allTextContents();
			expect(new Set(names).size).toBe(names.length);
		}

		// Only the workspace scrolls: nothing (such as the chart's screen-reader table) may stretch
		// the document past the window, which showed the page ground under the shell.
		expect(
			await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
		).toBeLessThanOrEqual(0);

		await shot(page, 'overview');
		expect(errors).toEqual([]);
	});

	test('every page renders without errors', async ({ page }) => {
		const errors = watchErrors(page);
		await signIn(page);
		await fixtures(page);

		for (const path of ['/', '/backups/', '/backups/storage/']) {
			await page.goto(path);
			await expect(page.locator('main h1')).toBeVisible();
			await expect(page.getByText('not found', { exact: false })).toHaveCount(0);
		}
		expect(errors).toEqual([]);
	});
});
