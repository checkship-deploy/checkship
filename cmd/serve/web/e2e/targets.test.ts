import { expect, test, type Page } from '@playwright/test';
import { ADMIN, openSignedIn, watchErrors } from './account';

/**
 * Targets against the real Go server. No server answers at these addresses, so their setup always
 * fails, which is the state with the most to show.
 */

const detail = (page: Page) => page.locator('main');
const list = (page: Page) => page.getByRole('region', { name: 'Targets', exact: true });
const row = (page: Page, name: string) => list(page).getByRole('link', { name });

async function addTarget(page: Page, name: string) {
	const answer = await page.request.post('/api/v1/targets', {
		data: { name, docker: { host: `${name}.e2e.invalid` } }
	});
	expect(answer.ok()).toBe(true);
	const { id } = await answer.json();
	await expect
		.poll(
			async () => (await (await page.request.get(`/api/v1/targets/${id}`)).json()).state.status,
			{ timeout: 30_000 }
		)
		.toBe(1);
	return id as string;
}

test('a new target: three steps, wrong fields, then its page', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/targets/new/');
	const main = detail(page);
	const next = main.getByRole('button', { name: 'Next' });

	await next.click();
	await expect(main.getByText('Enter the name or IP address of the server.')).toBeVisible();
	const server = main.getByRole('textbox', { name: 'Server' });
	await expect(server).toBeFocused();
	await server.fill('https://three-steps.e2e.invalid');
	await next.click();
	await expect(main.getByText('Only the name or IP address, such as')).toBeVisible();
	await server.fill('three-steps.e2e.invalid');
	await main.getByRole('textbox', { name: 'Private key' }).fill('not a key');
	await next.click();
	await expect(main.getByText('This is not a private key.')).toBeVisible();
	await main.getByRole('textbox', { name: 'Private key' }).fill('');
	await next.click();

	await main.getByRole('radio', { name: 'I do it myself' }).check();
	await expect(main.getByLabel('Root address')).toHaveCount(0);
	await next.click();

	// It suggests a name from the server.
	await expect(main.getByRole('textbox', { name: 'Name' })).toHaveValue('three-steps');
	await main.getByRole('button', { name: 'Create target' }).click();
	await expect(page).toHaveURL(/\/targets\/(?!new)[\w-]+\/$/);
	await expect(main.getByRole('heading', { level: 1 })).toHaveText('three-steps');
	await expect(row(page, 'three-steps')).toHaveAttribute('aria-current', 'page');

	// The page follows the setup without a reload.
	await expect(main.getByRole('heading', { name: 'What went wrong' })).toBeVisible({
		timeout: 30_000
	});
	await expect(main.getByText('Could not resolve hostname')).toBeVisible();
	expect(errors).toEqual([]);
});

test('settings change in place, and the old address still opens them', async ({ page }) => {
	await openSignedIn(page, '/targets/');
	const id = await addTarget(page, 'settings-target');
	await page.goto(`/targets/${id}/edit/`);
	await expect(page).toHaveURL(new RegExp(`/targets/${id}/settings/$`));
	const main = detail(page);

	const change = main.getByRole('button', { name: 'Change: Name' });
	await change.click();
	const name = main.getByRole('textbox', { name: 'Name' });
	await expect(name).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(change).toBeFocused();
	await change.click();
	await name.fill('renamed-target');
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Name saved.')).toBeVisible();
	await expect(main.getByRole('heading', { level: 1 })).toHaveText('renamed-target');

	// Saving what is saved already does nothing, and doesn't say otherwise.
	await main.getByRole('button', { name: 'Change: User and port' }).click();
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(main.getByLabel('Port', { exact: true })).toHaveCount(0);
	await expect(page.getByText('Saved. The target is being set up again.')).toHaveCount(0);

	await main.getByRole('button', { name: 'Change: User and port' }).click();
	await main.getByLabel('Port').fill('70000');
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(main.getByText('From 1 to 65535.')).toBeVisible();
	await main.getByLabel('Port').fill('2222');
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved. The target is being set up again.')).toBeVisible();
	const saved = await (await page.request.get(`/api/v1/targets/${id}`)).json();
	expect(saved.name).toBe('renamed-target');
	expect(saved.provider.data.port).toBe(2222);
});

test('a target without an address gets one that works without a domain', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/targets/');
	const answer = await page.request.post('/api/v1/targets', {
		data: { name: 'by-ip', docker: { host: '127.0.0.9', port: 1 } }
	});
	expect(answer.ok()).toBe(true);
	const { id } = await answer.json();
	const read = async () => (await page.request.get(`/api/v1/targets/${id}`)).json();
	await expect.poll(async () => (await read()).state.status, { timeout: 30_000 }).toBe(1);

	await page.goto(`/targets/${id}/`);
	const main = detail(page);
	await expect(main.getByText('Applications get no address from checkship.')).toBeVisible();
	await main.getByRole('link', { name: 'Set an address' }).click();
	await expect(page).toHaveURL(new RegExp(`/targets/${id}/settings/\\?change=address$`));

	await main.getByRole('radio', { name: 'checkship does it' }).check();
	const address = main.getByRole('textbox', { name: 'Root address' });
	await address.fill('http://127.0.0.9');
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(main.getByText("which an IP address can't have")).toBeVisible();
	await main.getByRole('button', { name: 'Use http://docker.localhost' }).click();
	await expect(address).toHaveValue('http://docker.localhost');
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved. The target is being set up again.')).toBeVisible();
	expect((await read()).url).toBe('http://docker.localhost');

	expect(errors).toEqual([]);
});

test('an address that only opens on the server: the one that fits is filled in', async ({
	page
}) => {
	await openSignedIn(page, '/targets/');
	const id = await addTarget(page, 'only-here');
	// The machine of checkship itself, opened at another address than localhost.
	const here = { url: 'http://docker.localhost', provider: { kind: 'docker', data: {} } };
	const targets: { id: string }[] = await (await page.request.get('/api/v1/targets')).json();
	const json = targets.map((target) => (target.id === id ? { ...target, ...here } : target));
	await page.route('**/api/v1/targets', (route) => route.fulfill({ json }));
	const sent: unknown[] = [];
	await page.route(`**/api/v1/targets/${id}`, async (route) => {
		if (route.request().method() !== 'PATCH') return route.fallback();
		sent.push(route.request().postDataJSON());
		await route.fulfill({ json: {} });
	});
	const main = detail(page);
	await page.goto(`/targets/${id}/`);
	await expect(main.getByText('Opens in a browser on this very machine only.')).toBeVisible();
	await expect(main.getByText("Applications won't open from here.")).toHaveCount(0);

	const { port } = new URL(page.url());
	await page.context().addCookies(
		(await page.context().cookies()).map(({ name, value }) => ({
			name,
			value,
			url: `http://panel.example.test:${port}`
		}))
	);
	await page.goto(`http://panel.example.test:${port}/targets/${id}/`);
	await expect(main.getByText("Applications won't open from here.")).toBeVisible();
	await main.getByRole('link', { name: 'Use http://example.test' }).click();
	await expect(main.getByRole('textbox', { name: 'Root address' })).toHaveValue(
		'http://example.test'
	);
	await expect(main.getByText('Filled in for you')).toBeVisible();
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved. The target is being set up again.')).toBeVisible();
	expect(sent).toEqual([{ url: 'http://example.test' }]);
});

test('a port that is taken: which one, and the two ways out', async ({ page }) => {
	await openSignedIn(page, '/targets/');
	const id = await addTarget(page, 'port-taken');
	const error =
		'driver failed programming external connectivity: Bind for 0.0.0.0:80 failed: port is already allocated (port 80 is used by the container my-nginx)';
	await page.route('**/api/v1/targets', async (route) => {
		const targets: { id: string }[] = await (await route.fetch()).json();
		const taken = { url: 'http://203.0.113.7.sslip.io', state: { status: 1, error_code: error } };
		await route.fulfill({
			json: targets.map((target) => (target.id === id ? { ...target, ...taken } : target))
		});
	});
	await page.goto(`/targets/${id}/`);
	const main = detail(page);
	await expect(main.getByText('used by the container my-nginx')).toBeVisible();
	await expect(main.getByText('Another program already uses port 80')).toBeVisible();
	await expect(main.getByText('sudo ss -ltnp "sport = :80"')).toBeVisible();
	await expect(main.getByRole('button', { name: 'Set up again' })).toBeVisible();
	await main.getByRole('link', { name: 'Change the address' }).click();
	await expect(main.getByRole('radio', { name: 'I do it myself' })).toBeVisible();
});

test('a target that is used stays, a free one goes after its name is typed', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/targets/');
	const used = await addTarget(page, 'used-target');
	const app = await page.request.post('/api/v1/apps', {
		data: { name: 'uses-target', production: { target: used }, staging: { target: used } }
	});
	expect(app.ok()).toBe(true);
	const { id } = await app.json();
	const deployment = await page.request.post(`/api/v1/apps/${id}/deployments`, {
		data: { environment: 'staging', raw: 'services: { web: { image: nginx } }' }
	});
	expect(deployment.ok()).toBe(true);

	// The logs of what it runs there, not of the other environment.
	await page.goto(`/targets/${used}/`);
	const main = detail(page);
	await expect(main.getByRole('link', { name: 'Logs of uses-target' })).toHaveAttribute(
		'href',
		`/apps/${id}/logs/?environment=staging`
	);

	await page.goto(`/targets/${used}/settings/`);
	await main.getByRole('button', { name: 'Delete: Delete this target' }).click();
	await expect(main.getByText('Move this application to another target first.')).toBeVisible();
	await expect(main.getByRole('link', { name: 'uses-target' })).toBeVisible();
	await expect(main.getByRole('button', { name: 'Delete target' })).toHaveCount(0);

	const free = await addTarget(page, 'free-target');
	await page.goto(`/targets/${free}/settings/`);
	await main.getByRole('button', { name: 'Delete: Delete this target' }).click();
	const confirm = main.getByRole('button', { name: 'Delete target' });
	await expect(confirm).toBeDisabled();
	await main.getByRole('textbox', { name: /free-target/ }).fill('free-target');
	await confirm.click();
	await expect(page).toHaveURL(/\/targets\/$/, { timeout: 15_000 });
	await expect(page.getByText('free-target is deleted.')).toBeVisible();
	await expect(row(page, 'free-target')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('the list is searched, and walked with the keyboard', async ({ page }) => {
	await openSignedIn(page, '/targets/');
	await addTarget(page, 'search-one');
	await addTarget(page, 'search-two');
	await page.reload();
	await expect(row(page, 'search-one')).toBeVisible();

	await page.keyboard.press('/');
	const search = page.getByRole('textbox', { name: 'Search targets' });
	await expect(search).toBeFocused();
	await search.fill('search-t');
	await expect(row(page, 'search-one')).toHaveCount(0);
	await expect(row(page, 'search-two')).toBeVisible();
	await search.fill('nothing like it');
	await expect(page.getByText('No target matches "nothing like it".')).toBeVisible();
	await page.getByRole('button', { name: 'Clear search' }).last().click();

	await row(page, 'search-one').focus();
	await page.keyboard.press('ArrowDown');
	await expect(row(page, 'search-two')).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(detail(page).getByRole('heading', { level: 1 })).toHaveText('search-two');

	await page.goto('/targets/no-such-target/');
	await expect(page.getByRole('heading', { name: 'Target not found' })).toBeVisible();
});

for (const width of [1440, 768, 390, 320]) {
	for (const locale of ['en', 'fr']) {
		test(`targets, registries and jobs fit ${width} pixels in ${locale}`, async ({ page }) => {
			const errors = watchErrors(page);
			await page.setViewportSize({ width, height: 900 });
			await page.addInitScript((value) => localStorage.setItem('locale', value), locale);
			await page.goto('/signin/?redirectTo=%2Ftargets%2F');
			const session = await page.request.post('/api/v1/sessions', { data: ADMIN });
			expect(session.ok()).toBe(true);
			const targets = await (await page.request.get('/api/v1/targets')).json();
			const id = targets[0]?.id ?? (await addTarget(page, `fits-${width}-${locale}`));
			for (const path of [
				'/targets/',
				'/targets/new/',
				`/targets/${id}/`,
				`/targets/${id}/settings/`,
				'/registries/',
				'/registries/new/',
				'/jobs/'
			]) {
				await page.goto(path);
				await expect(page.locator('main h1').filter({ visible: true }).first()).toBeVisible();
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
