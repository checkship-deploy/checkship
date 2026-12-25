import { expect, test, type Page } from '@playwright/test';
import { ADMIN, openSignedIn, watchErrors } from './account';
import { withWorld } from './overview-world';

/**
 * The Overview and the page with the failures. The first test is against the real server, the
 * others have a made-up history (overview-world.ts).
 */

const main = (page: Page) => page.locator('main');
const block = (page: Page, name: string) => main(page).getByRole('region', { name, exact: true });

/** Signs in without the form, and starts with the page that was asked for. */
async function signIn(page: Page, settings: Record<string, string> = {}) {
	await page.addInitScript((all) => {
		for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
	}, settings);
	const session = await page.request.post('/api/v1/sessions', { data: ADMIN });
	expect(session.ok()).toBe(true);
}

/** Nothing on the page asks to be pressed to be up to date. */
const expectNoRefresh = (page: Page) =>
	expect(main(page).getByRole('button', { name: /refresh|reload|try again/i })).toHaveCount(0);

test('an application shows up by itself, and its first deployment too', async ({ page }) => {
	const errors = watchErrors(page);
	// What other tests left behind is not in the way: this one starts with nothing.
	const isMine = (name: string) => name.startsWith('e2e-overview');
	await page.route(/\/api\/v1\/(apps|targets)$/, async (route) => {
		if (route.request().method() !== 'GET') return route.fallback();
		const all: { name: string }[] = await (await route.fetch()).json();
		return route.fulfill({ json: all.filter(({ name }) => isMine(name)) });
	});
	await openSignedIn(page, '/');
	await expect(page).toHaveURL(/\d\/$/);
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Your first deployment');
	await expect(main(page).getByRole('link', { name: 'New target' })).toHaveAttribute(
		'href',
		'/targets/new/'
	);

	const created = await page.request.post('/api/v1/targets', {
		data: { name: 'e2e-overview-target', docker: { host: 'overview.e2e.invalid', user: 'e2e' } }
	});
	const { id: target } = await created.json();
	await expect(
		main(page).getByText(/e2e-overview-target (is being|could not be) set up/)
	).toBeVisible();

	const app = await page.request.post('/api/v1/apps', {
		data: { name: 'e2e-overview', production: { target }, staging: { target } }
	});
	const { id } = await app.json();
	await expect(main(page).getByRole('link', { name: 'Deploy e2e-overview' })).toHaveAttribute(
		'href',
		`/apps/${id}/deployments/new/`
	);

	const services = 'services:\n  app:\n    image: busybox:1.37\n';
	await page.request.post(`/api/v1/apps/${id}/deployments`, {
		data: { environment: 'production', raw: services }
	});
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Overview');
	const activity = block(page, 'Activity');
	await expect(activity.getByRole('link', { name: 'e2e-overview #1' })).toBeVisible();
	await expect(main(page).getByText('Live', { exact: true }).first()).toBeVisible();
	// Its target can't be reached.
	await expect(
		block(page, 'Needs attention').getByText('e2e-overview #1 failed in production')
	).toBeVisible({ timeout: 30_000 });
	await expect(block(page, 'Live').getByText(/^Nothing deploys now\./)).toBeVisible();
	await expectNoRefresh(page);
	expect(errors).toEqual([]);
});

test('what runs is shown in large, and its end shows without a reload', async ({ page }) => {
	const errors = watchErrors(page);
	await signIn(page);
	const world = await withWorld(page);
	// One more behind the one that runs doesn't hide it.
	const behind = world.deployments.length;
	world.deployments.push({
		app: 'shop-api',
		number: 58,
		environment: 'production',
		at: Date.now() - 5000,
		waits: true
	});
	await page.goto('/');
	const live = block(page, 'Live');
	const around = block(page, 'Queue and targets');
	await expect(live.getByText('Deploying now')).toBeVisible();
	await expect(live.getByRole('link', { name: 'shop-api #57' })).toHaveAttribute(
		'href',
		'/apps/shop-api/deployments/57/'
	);
	const next = around.getByRole('link', { name: /^Next: shop-web #28/ });
	await expect(next).toContainText('and 1 more after it');
	await expect(next).toHaveAttribute('href', /\/apps\/shop-web\/deployments\/28\/$/);
	world.deployments.splice(behind, 1);
	await page.reload();
	await expect(next).not.toContainText('more');
	await expect(live.getByText('#12 RUN npm ci --omit=dev')).toBeVisible();
	await expect(live.getByText('building images')).toBeVisible();
	await expect(live.getByText(/^(of about|usually) \d+ s$/)).toBeVisible();

	for (const one of world.deployments) one.took ??= 41;
	for (const one of world.deployments) one.waits = false;
	await expect(live.getByText('Nothing deploys now. This was the latest.')).toBeVisible({
		timeout: 15_000
	});
	await expect(live.getByText('41 s', { exact: true })).toBeVisible();
	await expect(around.getByText('Nothing waits')).toBeVisible();
	await expectNoRefresh(page);
	expect(errors).toEqual([]);
});

test('a failed one says why in the place of its log', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	world.deployments = world.deployments.filter(({ took, app }) => took && app === 'blog');
	await page.goto('/');
	const live = block(page, 'Live');
	await expect(live.getByRole('link', { name: 'blog #29' })).toBeVisible();
	await expect(live.getByText('Docker could not build or start it.')).toBeVisible();
	await expect(live.getByText(/Production, failed/)).toBeVisible();
});

test('what needs attention can be fixed from here', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	let asked = 0;
	await page.route('**/api/v1/targets/target-local/reconfigure', (route) => {
		asked += 1;
		world.target = { status: 0, error: null };
		return route.fulfill({ status: 204 });
	});
	await page.goto('/');
	const attention = block(page, 'Needs attention');
	await expect(attention.getByText('blog #29 failed in production')).toBeVisible();
	await expect(attention.getByRole('link', { name: 'See why' })).toHaveAttribute(
		'href',
		'/apps/blog/deployments/29/'
	);
	await expect(attention.getByText('1 job keeps failing')).toBeVisible();
	const ground = block(page, 'Queue and targets');
	await expect(ground.getByText('1 failed')).toBeVisible();
	await expect(ground.getByText('1 job in the queue')).toBeVisible();

	await attention.getByRole('button', { name: 'Set up again' }).click();
	await expect(attention.getByText('Home server is being set up')).toBeVisible();
	await expect(ground.getByText('1 being set up')).toBeVisible();
	expect(asked).toBe(1);

	world.target = { status: 2, error: null };
	world.jobs = [];
	world.deployments = world.deployments.filter(({ error }) => !error);
	await expect(attention.getByText('Nothing needs attention')).toBeVisible({ timeout: 15_000 });
	await expect(ground.getByText('2 ready')).toBeVisible();
});

test('the period and the environment are in the address, and change what follows', async ({
	page
}) => {
	await signIn(page);
	const world = await withWorld(page);
	await page.goto('/');
	const all = block(page, 'Day by day').getByRole('group');
	await expect(all).toBeVisible();

	await main(page).locator('label', { hasText: '7 days' }).click();
	await expect(page).toHaveURL(/\/\?range=7$/);
	await expect(
		main(page)
			.getByText(/, compared with the 7 days before$/)
			.first()
	).toBeVisible();
	await main(page).getByRole('combobox', { name: 'Environment' }).selectOption('Staging');
	await expect(page).toHaveURL(/\/\?range=7&environment=staging$/);
	await expect(block(page, 'By environment').getByRole('listitem')).toHaveCount(1);
	await expect(block(page, 'Activity').getByText('Production')).toHaveCount(0);

	// Two changes at once are both kept.
	await page.evaluate(() => {
		const all = [...document.querySelectorAll<HTMLInputElement>('main input[type=radio]')];
		all.find((one) => one.value === '90')?.click();
		const select = document.querySelector<HTMLSelectElement>('main select')!;
		select.value = 'production';
		select.dispatchEvent(new Event('change', { bubbles: true }));
	});
	await expect(page).toHaveURL(/\/\?range=90&environment=production$/);
	await page.goto('/?range=7&environment=staging');

	// A reload keeps them, and an unknown one is the usual one.
	await page.reload();
	await expect(main(page).getByRole('radio', { name: '7 days' })).toBeChecked();
	await page.goto('/?range=365&environment=moon');
	await expect(main(page).getByRole('radio', { name: '30 days' })).toBeChecked();

	// Nothing in this period leads to a longer one.
	world.deployments = world.deployments.filter(({ at }) => at < Date.now() - 40 * 86_400_000);
	await page.goto('/?range=7');
	await expect(main(page).getByText('No deployments in the last 7 days')).toBeVisible();
	await main(page).getByRole('button', { name: 'Show 90 days' }).click();
	await expect(page).toHaveURL(/\/\?range=90$/);
	await expect(all).toBeVisible();
});

test('a day with failures leads to them, and Back comes back', async ({ page }) => {
	const errors = watchErrors(page);
	await signIn(page);
	await withWorld(page);
	await page.goto('/?range=7');
	const chart = block(page, 'Day by day').getByRole('group');
	await chart.focus();
	await page.keyboard.press('ArrowLeft');
	const status = block(page, 'Day by day').getByRole('status');
	// Both rows are about the same day.
	await expect(status).toContainText(/\d+ deployments, 2 failed.*, usually .*, slowest /);
	await expect(
		block(page, 'Day by day').getByRole('link', { name: 'See 2 failures' })
	).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/failures\/\?day=[\d-]+&range=7$/);
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Failed deployments');
	await expect(main(page).getByRole('heading', { name: 'Today' })).toBeFocused();

	const blog = main(page).getByRole('listitem').filter({ hasText: 'blog #29' });
	await expect(blog).toContainText('Docker could not build or start it.');
	await expect(blog).toContainText('Still broken');
	await main(page).locator('label', { hasText: '30 days' }).click();
	await expect(main(page).getByRole('listitem').filter({ hasText: 'shop-web #25' })).toContainText(
		/Works again since #\d+/
	);
	await blog.getByRole('button', { name: /blog #29/ }).click();
	await expect(page.getByRole('menuitem', { name: 'Open deployment' })).toHaveAttribute(
		'href',
		'/apps/blog/deployments/29/'
	);
	await page.keyboard.press('Escape');

	await page.goBack();
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Overview');
	await expect(main(page).getByRole('radio', { name: '7 days' })).toBeChecked();
	expect(errors).toEqual([]);
});

test('the chart is a table too', async ({ page }) => {
	await signIn(page);
	await withWorld(page);
	await page.goto('/');
	const it = block(page, 'Day by day');
	await it.getByRole('button', { name: 'Show as table' }).click();
	for (const name of ['Day', 'Worked', 'Failed', 'Usual time', 'Slowest']) {
		await expect(it.getByRole('columnheader', { name, exact: true })).toBeVisible();
	}
	await expect(it.getByRole('row')).toHaveCount(31);
	await it.getByRole('button', { name: 'Show chart' }).click();
	await expect(it.getByRole('table')).toHaveCount(0);
});

test('the filters stay in sight as far as they reach', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 700 });
	await signIn(page);
	await withWorld(page);
	await page.goto('/');
	const filters = main(page).getByText(/, compared with the 30 days before$/);
	const top = async () => Math.round((await filters.boundingBox())!.y);
	await expect(block(page, 'Applications').getByRole('row')).toHaveCount(7);
	await block(page, 'Applications').evaluate((it) => it.scrollIntoView({ block: 'center' }));
	expect(await top()).toBeGreaterThanOrEqual(0);
	expect(await top()).toBeLessThan(60);
	// They don't change the activity's place on the screen: they leave before it.
	await block(page, 'Activity').getByRole('listitem').last().scrollIntoViewIfNeeded();
	const activity = (await block(page, 'Activity').boundingBox())!.y;
	expect(await top()).toBeLessThan(Math.max(0, activity));
});

test('applications are sorted and turned over, and older activity is added', async ({ page }) => {
	await signIn(page);
	await withWorld(page);
	await page.goto('/');
	const apps = block(page, 'Applications');
	const rows = apps.getByRole('table').getByRole('row');
	await expect(rows).toHaveCount(7);
	const strip = apps.getByRole('img', { name: /^Last 20/ }).first();
	await expect(strip).toBeVisible();
	await strip.locator('span').last().hover();
	await expect(apps.getByText(/^#\d+ (Deploying|Succeeded|Failed|Waiting)/)).toBeVisible();
	const worst = apps.getByRole('columnheader', { name: 'Failed' });
	await worst.getByRole('button').click();
	await expect(worst).toHaveAttribute('aria-sort', 'descending');
	await expect(rows.nth(1)).toContainText('blog');
	await apps.getByRole('button', { name: 'Next' }).click();
	await expect(apps.getByText('7 to 7 of 7')).toBeVisible();
	await expect(rows).toHaveCount(2);
	await expect(rows.nth(1)).toContainText('Not deployed yet');
	await apps.getByRole('button', { name: 'Previous' }).click();
	await expect(rows).toHaveCount(7);

	const activity = block(page, 'Activity');
	await expect(activity.getByRole('listitem')).toHaveCount(8);
	await activity.getByRole('button', { name: 'Load older' }).click();
	await expect(activity.getByRole('listitem')).toHaveCount(16);
	const links = await activity.getByRole('listitem').getByRole('link').allTextContents();
	expect(new Set(links).size).toBe(16);
});

test('a part that does not load says when it tries again, then comes back', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	world.broken = /^\/dashboard\/summary/;
	await page.goto('/');
	const problem = main(page).getByRole('status').filter({ hasText: 'The figures didn’t load.' });
	await expect(problem).toContainText(/Trying again (in \d+ s|now)/);
	await expect(block(page, 'Activity').getByRole('listitem')).toHaveCount(8);
	await expectNoRefresh(page);
	world.broken = undefined;
	await expect(block(page, 'Day by day').getByRole('group')).toBeVisible({
		timeout: 15_000
	});
	await expect(problem).toHaveCount(0);
});

test('without the server the last numbers stay, with their age', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	let isDown = false;
	await page.route('**/api/v1/events', (route) => (isDown ? route.abort() : route.fallback()));
	isDown = true;
	await page.goto('/');
	await expect(main(page).getByText('Not live')).toBeVisible();
	await expect(main(page).getByText(/next update in \d+ s|updating now/)).toBeVisible();
	await expect(block(page, 'Activity').getByRole('listitem')).toHaveCount(8);

	world.broken = /./;
	const alert = main(page).getByText(/checkship doesn’t answer\./);
	await expect(alert).toBeVisible({ timeout: 25_000 });
	await expect(block(page, 'Activity').getByRole('listitem')).toHaveCount(8);
	await expectNoRefresh(page);
	world.broken = undefined;
	isDown = false;
	await expect(alert).toHaveCount(0, { timeout: 25_000 });
	await expect(main(page).getByText('Not live')).toHaveCount(0, { timeout: 15_000 });
});

test('when nothing loads, the page says so and comes back by itself', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	world.broken = /^\/apps$/;
	await page.goto('/');
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText(
		'The overview didn’t load'
	);
	await expect(main(page).getByText(/Trying again/)).toBeVisible();
	await expectNoRefresh(page);
	world.broken = undefined;
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Overview', {
		timeout: 15_000
	});
});

test('the logo and the sidebar lead here, without a page load', async ({ page }) => {
	await signIn(page);
	await withWorld(page);
	await page.goto('/settings/');
	await page.evaluate(() => Object.assign(window, { isSamePage: true }));
	const menu = page.getByRole('navigation', { name: 'Main' });
	await menu.getByRole('link', { name: 'Overview' }).click();
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Overview');
	await expect(menu.getByRole('link', { name: 'Overview' })).toHaveAttribute(
		'aria-current',
		'page'
	);
	await menu.getByRole('link', { name: 'Settings' }).click();
	await expect(page).toHaveURL(/\/settings\/$/);
	await page.getByRole('link', { name: 'checkship', exact: true }).first().click();
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Overview');
	expect(await page.evaluate(() => 'isSamePage' in window)).toBe(true);
	// Backups is a page of the other half.
	await menu.getByRole('link', { name: 'Backups' }).click();
	await expect(page).toHaveURL(/\/backups\/$/);
	expect(await page.evaluate(() => 'isSamePage' in window)).toBe(false);
});

for (const width of [1440, 768, 390, 320]) {
	for (const locale of ['en', 'fr']) {
		test(`fits ${width} pixels in ${locale}`, async ({ page }) => {
			const errors = watchErrors(page);
			await page.setViewportSize({ width, height: 900 });
			await signIn(page, { locale });
			const world = await withWorld(page);
			const fits = async () => {
				await expect(page.locator('html')).toHaveAttribute('lang', locale);
				// Less is fine: that is the place kept for the scrollbar.
				for (const box of ['html', 'main']) {
					expect(
						await page.locator(box).evaluate((it) => it.scrollWidth - it.clientWidth)
					).toBeLessThanOrEqual(0);
				}
			};
			for (const path of ['/', '/?range=7&environment=staging', '/?range=90', '/failures/']) {
				await page.goto(path);
				await expect(main(page).getByRole('listitem').last()).toBeVisible();
				await fits();
			}
			world.deployments = [];
			await page.goto('/');
			await expect(main(page).getByRole('listitem')).toHaveCount(3);
			await fits();
			expect(errors).toEqual([]);
		});
	}
}
