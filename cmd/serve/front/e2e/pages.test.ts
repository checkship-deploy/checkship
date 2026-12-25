import { expect, test, type Page } from '@playwright/test';

/**
 * The pages that are still in Svelte, against the real Go API. Creates its own target and
 * application, so it runs on its own.
 */

const ADMIN = { email: 'admin@example.com', password: 'admin' };

async function signIn(page: Page, path = '/backups/') {
	await page.goto(`/signin/?redirectTo=${encodeURIComponent(path)}`);
	await page.getByLabel('Email').fill(ADMIN.email);
	await page.getByLabel('Password', { exact: true }).fill(ADMIN.password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}$`));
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

	test('every page renders without errors', async ({ page }) => {
		const errors = watchErrors(page);
		await signIn(page);
		await fixtures(page);

		for (const path of ['/backups/', '/backups/storage/']) {
			await page.goto(path);
			await expect(page.locator('main h1')).toBeVisible();
			await expect(page.getByText('not found', { exact: false })).toHaveCount(0);
		}
		expect(errors).toEqual([]);
	});
});
