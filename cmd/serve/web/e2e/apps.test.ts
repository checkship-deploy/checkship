import { expect, test, type Page } from '@playwright/test';
import { ADMIN, openSignedIn, watchErrors } from './account';

/**
 * Applications against the real Go server. No server answers at the address of their target, so
 * every deployment fails, which is the state with the most to show.
 */

const COMPOSE = `services:
  app:
    image: nginx:1.27-alpine
    ports:
      - "8080:80"
`;

type Named = { id: string; name: string };

const main = (page: Page) => page.locator('main');

async function target(page: Page) {
	const all: Named[] = await (await page.request.get('/api/v1/targets')).json();
	const there = all.find(({ name }) => name === 'apps-target');
	if (there) return there.id;
	const answer = await page.request.post('/api/v1/targets', {
		data: { name: 'apps-target', docker: { host: 'apps.e2e.invalid' }, url: 'http://apps.e2e.test' }
	});
	expect(answer.ok()).toBe(true);
	return ((await answer.json()) as Named).id;
}

async function addApp(page: Page, name: string, more = {}) {
	const all: Named[] = await (await page.request.get('/api/v1/apps')).json();
	const there = all.find((app) => app.name === name);
	if (there) return there.id;
	const where = { target: await target(page) };
	const answer = await page.request.post('/api/v1/apps', {
		data: { name, production: where, staging: where, ...more }
	});
	expect(answer.ok()).toBe(true);
	return ((await answer.json()) as Named).id;
}

/** Queues one and waits until it has failed. */
async function deploy(page: Page, app: string, environment = 'production') {
	const answer = await page.request.post(`/api/v1/apps/${app}/deployments`, {
		data: { environment, raw: COMPOSE }
	});
	expect(answer.ok()).toBe(true);
	const { deployment_number: number } = await answer.json();
	const path = `/api/v1/apps/${app}/deployments/${number}`;
	await expect
		.poll(async () => (await (await page.request.get(path)).json()).state.finished_at, {
			timeout: 30_000
		})
		.toBeTruthy();
	return number as number;
}

test('a template asks for what it needs, then opens its first deployment', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/apps/');
	const where = await target(page);
	await page.reload();

	await page.getByRole('button', { name: 'New application' }).first().click();
	await page.getByRole('menuitem', { name: /From a template/ }).click();
	await expect(page).toHaveURL(/\/apps\/templates\/$/);
	await page.getByRole('textbox', { name: 'Search templates' }).fill('goti');
	await main(page)
		.getByRole('link', { name: /^Gotify/ })
		.click();
	await expect(page).toHaveURL(/\/apps\/templates\/gotify\/$/);
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('Gotify');

	const deployIt = main(page).getByRole('button', { name: 'Deploy', exact: true });
	const user = main(page).locator('#template-GOTIFY_DEFAULTUSER_NAME');
	const password = main(page).locator('#template-GOTIFY_DEFAULTUSER_PASS');
	await expect(main(page).getByText('Fill in 2 settings to deploy.')).toBeVisible();
	await main(page).getByRole('textbox', { name: 'Name', exact: true }).fill('e2e-gotify');
	// Never the Docker of the machine that runs the tests.
	await main(page).getByLabel('Target').selectOption(where);
	await user.fill('ops');
	await password.fill('short');
	await password.blur();
	await expect(main(page).getByText('Use at least 8 characters.')).toBeVisible();
	await main(page).getByRole('button', { name: 'Generate', exact: true }).click();
	await expect(password).toHaveValue(/^[0-9a-f]{20}$/);

	const created = page.waitForResponse(
		(answer) => answer.url().endsWith('/api/v1/apps') && answer.request().method() === 'POST'
	);
	const queued = page.waitForResponse(
		(answer) => answer.url().endsWith('/deployments') && answer.request().method() === 'POST'
	);
	await deployIt.click();
	const app = await (await created).json();
	expect(app.production.vars.gotify.GOTIFY_DEFAULTUSER_NAME).toBe('ops');
	expect(app.staging.vars.gotify.GOTIFY_DEFAULTUSER_PASS).toMatch(/^[0-9a-f]{20}$/);
	const { source } = await (await queued).json();
	expect(source.discriminator).toBe('raw');
	expect(source.data).toContain('image: gotify/server:3.1.1');
	await expect(page).toHaveURL(new RegExp(`/apps/${app.id}/deployments/1/$`));
	await expect(main(page).getByRole('heading', { name: 'What went wrong' })).toBeVisible({
		timeout: 30_000
	});

	// What was typed is found again on its page.
	await page.goto(`/apps/${app.id}/?access`);
	await expect(main(page).getByText('Sign-in and connection')).toBeVisible();
	await expect(main(page).getByText('ops', { exact: true }).first()).toBeVisible();

	// A name is taken once on a target.
	await addApp(page, 'uptime-kuma');
	await page.goto('/apps/templates/uptime-kuma/');
	const name = main(page).getByRole('textbox', { name: 'Name', exact: true });
	await main(page).getByLabel('Target').selectOption(where);
	await name.fill('uptime-kuma');
	await expect(
		main(page).getByText('An application on apps-target already has this name.')
	).toBeVisible();
	await expect(main(page).getByText('Fix the name to deploy.')).toBeVisible();
	expect(errors).toEqual([]);
});

test('an application of your own: wrong fields, then its page and its first deployment', async ({
	page
}) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/apps/');
	const where = await target(page);
	await page.goto('/apps/new/');
	const create = main(page).getByRole('button', { name: 'Create application' });
	for (const place of ['Production runs on', 'Staging runs on'])
		await main(page).getByLabel(place).selectOption(where);
	const name = main(page).getByRole('textbox', { name: 'Name', exact: true });

	await create.click();
	await expect(main(page).getByText('Give it a name.')).toBeVisible();
	await expect(name).toBeFocused();
	await name.fill('Shop!');
	await main(page)
		.getByRole('checkbox', { name: /Its code is in Git/ })
		.check();
	await main(page).getByRole('textbox', { name: 'Repository address' }).fill('github.com/you');
	await create.click();
	await expect(main(page).getByText('Only small letters, digits, - and _.')).toBeVisible();
	await expect(main(page).getByText(/Enter the full address, such as/)).toBeVisible();
	await name.fill('e2e-shop');
	await main(page)
		.getByRole('checkbox', { name: /Its code is in Git/ })
		.uncheck();
	await create.click();
	await expect(page).toHaveURL(/\/apps\/(?!new)[\w-]+\/$/);
	await expect(page.getByText('Created. It has nothing to run yet.')).toBeVisible();
	await expect(
		main(page).getByRole('heading', { name: 'Make the first deployment' })
	).toBeVisible();
	const app = page.url().split('/').at(-2);

	// It was opened, so it is in the sidebar.
	await expect(
		page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: /e2e-shop/ })
	).toBeVisible();

	await page.goto(`/apps/${app}/deployments/new/?environment=staging`);
	const send = main(page).getByRole('button', { name: 'Deploy to staging' });
	await send.click();
	await expect(main(page).getByText('Write a compose file.')).toBeVisible();
	await main(page)
		.locator('input[type="file"]')
		.setInputFiles({
			name: 'compose.yml',
			mimeType: 'text/yaml',
			buffer: Buffer.from(COMPOSE)
		});
	await expect(main(page).locator('#deploy-compose')).toHaveValue(COMPOSE);
	await expect(main(page).getByText('Services: app.')).toBeVisible();
	await main(page).getByText('Do the same from a script').click();
	await expect(main(page).getByText(/curl -i -X POST/)).toBeVisible();

	await main(page)
		.getByRole('radio', { name: /Archive/ })
		.check();
	const file = main(page).locator('input[type="file"]');
	await file.setInputFiles({
		name: 'notes.pdf',
		mimeType: 'application/pdf',
		buffer: Buffer.from('%PDF')
	});
	await send.click();
	await expect(main(page).getByText('It has to be a .tar.gz file.')).toBeVisible();

	await main(page)
		.getByRole('radio', { name: /Compose file/ })
		.check();
	await send.click();
	await expect(page).toHaveURL(new RegExp(`/apps/${app}/deployments/1/$`));
	await expect(main(page).getByRole('heading', { name: 'What went wrong' })).toBeVisible({
		timeout: 30_000
	});

	// The same source again, asked in place.
	await main(page).getByRole('button', { name: 'Redeploy', exact: true }).click();
	const question = main(page).getByRole('group', { name: /Deploys #1 again to staging/ });
	await expect(question.getByRole('button', { name: 'Not now' })).toBeFocused();
	// The question has a background of its own: the button that says yes is still read there.
	const [ink, paper] = await page.evaluate(() => {
		const { color, backgroundColor } = getComputedStyle(document.body);
		return [color, backgroundColor];
	});
	const yes = question.getByRole('button', { name: 'Redeploy' });
	await expect(yes).toHaveCSS('background-color', ink);
	await expect(yes).toHaveCSS('color', paper);
	await page.keyboard.press('Escape');
	await expect(question).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('settings change in place, variables and domains on their own pages', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/apps/');
	const app = await addApp(page, 'e2e-settings');
	await page.goto(`/apps/${app}/edit/`);

	const change = main(page).getByRole('button', { name: 'Change: Git' });
	await change.click();
	await page.keyboard.press('Escape');
	await expect(change).toBeFocused();
	await change.click();
	await main(page)
		.getByRole('checkbox', { name: /Its code is in Git/ })
		.check();
	const address = main(page).getByRole('textbox', { name: 'Repository address' });
	await address.fill('https://git.e2e.invalid/you/shop.git');
	await main(page).getByRole('button', { name: 'Save', exact: true }).click();
	await expect(main(page).getByText('git.e2e.invalid/you/shop').first()).toBeVisible();

	await page.goto(`/apps/${app}/edit/variables/?environment=staging`);
	await expect(main(page).getByRole('heading', { name: 'Variables, staging' })).toBeVisible();
	await main(page).getByRole('button', { name: 'Add a service' }).click();
	await main(page).getByRole('textbox', { name: 'Variables' }).fill('LOG_LEVEL=debug');
	const save = main(page).getByRole('button', { name: 'Save variables' });
	await save.click();
	await expect(main(page).getByText('Name the service, as in the compose file.')).toBeVisible();
	await main(page).getByRole('textbox', { name: 'Service', exact: true }).fill('app');
	await save.click();
	await expect(page).toHaveURL(new RegExp(`/apps/${app}/edit/$`));

	await page.goto(`/apps/${app}/edit/domains/`);
	await main(page).getByRole('textbox', { name: 'Name of the service' }).fill('app');
	await page.keyboard.press('Enter');
	const domain = main(page).getByRole('textbox', { name: 'Add a domain to app' });
	await domain.fill('https://shop.e2e.test/x');
	await page.keyboard.press('Enter');
	await expect(main(page).getByText('Only the domain: no https://, port or path.')).toBeVisible();
	await domain.fill('shop.e2e.test');
	await page.keyboard.press('Enter');
	await expect(main(page).getByText('shop.e2e.test', { exact: true }).first()).toBeVisible();
	// What to create at the DNS provider is known before anything is saved.
	await expect(main(page).getByRole('cell', { name: 'e2e-settings.apps.e2e.test' })).toBeVisible();
	await main(page).getByRole('button', { name: 'Save domains' }).click();
	await expect(page.getByText('Saved.', { exact: true })).toBeVisible();

	const saved = await (await page.request.get(`/api/v1/apps/${app}`)).json();
	expect(saved.version_control.url).toBe('https://git.e2e.invalid/you/shop.git');
	expect(saved.staging.vars).toEqual({ app: { LOG_LEVEL: 'debug' } });
	expect(saved.production.domains).toEqual({ app: ['shop.e2e.test'] });

	// One domain serves one application.
	const other = await addApp(page, 'e2e-second');
	await page.goto(`/apps/${other}/edit/domains/`);
	await main(page).getByRole('textbox', { name: 'Name of the service' }).fill('app');
	await page.keyboard.press('Enter');
	await main(page).getByRole('textbox', { name: 'Add a domain to app' }).fill('shop.e2e.test');
	await page.keyboard.press('Enter');
	await main(page).getByRole('button', { name: 'Save domains' }).click();
	await expect(main(page).getByText(/The application e2e-settings uses it/)).toBeVisible();
	expect(errors).toEqual([]);
});

test('deployments are filtered, and the compose file of the last one is there', async ({
	page
}) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/apps/');
	const app = await addApp(page, 'e2e-history');
	await deploy(page, app);
	await deploy(page, app, 'staging');

	await page.goto(`/apps/${app}/deployments/`);
	const list = main(page).getByRole('navigation', { name: 'Deployments' }).getByRole('region');
	await expect(list.getByRole('link')).toHaveCount(2);
	const search = main(page).getByRole('textbox', { name: 'Search by number, branch or commit' });
	await search.fill('no-such-branch');
	await expect(main(page).getByText('No deployment matches.')).toBeVisible();
	await main(page).getByRole('button', { name: 'Clear filters' }).click();
	await expect(list.getByRole('link')).toHaveCount(2);
	await main(page).getByLabel('Environment').selectOption({ label: 'Staging' });
	await expect(list.getByRole('link')).toHaveCount(1);
	await list.getByRole('link').click();
	await expect(page).toHaveURL(new RegExp(`/apps/${app}/deployments/2/$`));
	await expect(main(page).getByRole('heading', { name: /#2/ }).first()).toBeVisible();

	await page.goto(`/apps/${app}/compose/`);
	await expect(main(page).getByRole('textbox', { name: 'Compose file' })).toHaveValue(COMPOSE);
	await expect(
		main(page).getByRole('button', { name: 'Save and deploy to production' })
	).toBeVisible();

	// The address other pages and bookmarks have for the logs.
	await page.goto(`/apps/${app}/logs/?environment=staging`);
	await expect(main(page).getByRole('radio', { name: 'Staging' })).toBeChecked();
	expect(errors).toEqual([]);
});

test('an application goes after its name is typed', async ({ page }) => {
	await openSignedIn(page, '/apps/');
	const app = await addApp(page, 'e2e-delete');
	await page.goto(`/apps/${app}/edit/`);
	await main(page).getByRole('button', { name: 'Delete: Delete this application' }).click();
	const confirm = main(page).getByRole('button', { name: 'Delete application' });
	await expect(confirm).toBeDisabled();
	await main(page)
		.getByRole('checkbox', { name: /Back up volumes first/ })
		.uncheck();
	await main(page)
		.getByRole('textbox', { name: /e2e-delete/ })
		.fill('e2e-delete');
	await confirm.click();
	await expect
		.poll(async () => (await page.request.get(`/api/v1/apps/${app}`)).status(), {
			timeout: 30_000
		})
		.toBe(404);
	await page.goto(`/apps/${app}/`);
	await expect(page.getByRole('heading', { name: 'Application not found' })).toBeVisible();
	await page.goto('/apps/no-such-app/deployments/');
	await expect(page.getByRole('heading', { name: 'Application not found' })).toBeVisible();
});

test('the list is searched, and an application opens without a page load', async ({ page }) => {
	await openSignedIn(page, '/apps/');
	await addApp(page, 'e2e-find-one');
	await addApp(page, 'e2e-find-two');
	await page.reload();
	const rows = main(page).getByRole('table', { name: 'Applications' });
	await expect(rows.getByRole('link', { name: 'e2e-find-one' })).toBeVisible();
	await page.keyboard.press('/');
	const search = main(page).getByRole('textbox', { name: 'Search applications' });
	await expect(search).toBeFocused();
	await search.fill('find-two');
	await expect(rows.getByRole('link', { name: 'e2e-find-one' })).toHaveCount(0);

	await page.evaluate(() => Object.assign(window, { isSamePage: true }));
	await rows.getByRole('link', { name: 'e2e-find-two' }).click();
	await expect(main(page).getByRole('heading', { level: 1 })).toHaveText('e2e-find-two');
	expect(await page.evaluate(() => 'isSamePage' in window)).toBe(true);
	await page
		.getByRole('navigation', { name: 'Main' })
		.getByRole('link', { name: 'Targets' })
		.click();
	await expect(page).toHaveURL(/\/targets\/$/);
	expect(await page.evaluate(() => 'isSamePage' in window)).toBe(true);
});

for (const width of [1440, 768, 390, 320]) {
	for (const locale of ['en', 'fr']) {
		test(`the application pages fit ${width} pixels in ${locale}`, async ({ page }) => {
			test.slow();
			const errors = watchErrors(page);
			await page.setViewportSize({ width, height: 900 });
			await page.addInitScript((value) => localStorage.setItem('locale', value), locale);
			await page.goto('/signin/?redirectTo=%2Fapps%2F');
			const session = await page.request.post('/api/v1/sessions', { data: ADMIN });
			expect(session.ok()).toBe(true);
			const app = await addApp(page, 'e2e-fits', {
				version_control: { url: 'https://git.e2e.invalid/a-long-name/and-a-long-repository.git' }
			});
			const { deployment_number: last } =
				(await (await page.request.get(`/api/v1/apps/${app}/deployments`)).json()).data[0] ?? {};
			const number = last ?? (await deploy(page, app));
			const own = `/apps/${app}/`;
			for (const path of [
				'/apps/',
				'/apps/new/',
				'/apps/templates/',
				'/apps/templates/gitea/',
				own,
				`${own}?access`,
				`${own}deployments/`,
				`${own}deployments/new/`,
				`${own}deployments/${number}/`,
				`${own}compose/`,
				`${own}logs/`,
				`${own}backups/`,
				`${own}backups/new/`,
				`${own}backups/upload/`,
				`${own}edit/`,
				`${own}edit/variables/`,
				`${own}edit/domains/`
			]) {
				await page.goto(path);
				await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible();
				await expect(page.locator('main [aria-busy="true"]')).toHaveCount(0);
				// Less is fine: that is the place kept for the scrollbar.
				expect(
					await page.evaluate(
						() => document.documentElement.scrollWidth - document.documentElement.clientWidth
					),
					path
				).toBeLessThanOrEqual(0);
			}
			expect(errors).toEqual([]);
		});
	}
}
