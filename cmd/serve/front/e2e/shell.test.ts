import { expect, test, type Page } from '@playwright/test';

/**
 * Signed-in shell and the rebuilt pages (DESIGN.md §5) against the real Go API. Screenshots go to
 * each test's output folder (test-results/) for review.
 */

const ADMIN = { email: 'admin@example.com', password: 'admin' };

async function signIn(page: Page, path = '/backups/') {
	await page.goto(`/signin/?redirectTo=${encodeURIComponent(path)}`);
	await page.getByLabel('Email').fill(ADMIN.email);
	await page.getByLabel('Password', { exact: true }).fill(ADMIN.password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(new RegExp(`${path.replaceAll('/', '\\/')}$`));
}

async function shot(page: Page, name: string) {
	await page.screenshot({ path: test.info().outputPath(`${name}.png`), fullPage: true });
}

/** No line on a box: zero-width borders, or borders drawn in a transparent colour. */
async function expectNoLines(page: Page, selector: string) {
	const edges = await page.locator(selector).evaluateAll((elements) =>
		elements.map((el) => {
			const s = getComputedStyle(el);
			return ['Top', 'Right', 'Bottom', 'Left'].every((side) => {
				const width = s.getPropertyValue(`border-${side.toLowerCase()}-width`);
				const color = s.getPropertyValue(`border-${side.toLowerCase()}-color`);
				return width === '0px' || color === 'rgba(0, 0, 0, 0)';
			});
		})
	);
	expect(edges.length).toBeGreaterThan(0);
	expect(edges.every(Boolean)).toBe(true);
}

test.describe('desktop shell', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('title bar, sidebar and workspace, with no lines between them', async ({ page }) => {
		await signIn(page);

		const header = page.locator('header').first();
		const headerBox = (await header.boundingBox())!;
		expect(headerBox.height).toBe(56);

		// The logo sits on the sidebar toggle's centre line, both clear of the window's top edge.
		const toggle = (await page.getByRole('button', { name: 'Collapse sidebar' }).boundingBox())!;
		const logo = (await page.getByRole('link', { name: 'checkship' }).first().boundingBox())!;
		expect(Math.abs(logo.y + logo.height / 2 - (toggle.y + toggle.height / 2))).toBeLessThanOrEqual(
			1
		);
		expect(toggle.y).toBeGreaterThanOrEqual(10);

		const avatar = page.getByRole('button', { name: `Account: ${ADMIN.email}` });
		await expect(avatar).toBeVisible();
		await expect(avatar).toHaveCSS('border-radius', /^(18px|50%|9999px|3.35544e\+07px)$/);
		const avatarBox = (await avatar.boundingBox())!;
		expect(avatarBox.width).toBe(36);
		expect(avatarBox.x + avatarBox.width).toBeGreaterThan(1400);
		// The avatar keeps at least 8px from the workspace panel below it.
		const mainTop = (await page.locator('main').boundingBox())!.y;
		expect(mainTop - (avatarBox.y + avatarBox.height)).toBeGreaterThanOrEqual(8);

		// The language menu sits just left of the avatar.
		const language = (await page.getByRole('button', { name: /^Language:/ }).boundingBox())!;
		expect(language.x + language.width).toBeLessThanOrEqual(avatarBox.x);
		expect(avatarBox.x - (language.x + language.width)).toBeLessThanOrEqual(12);

		const aside = page.locator('aside');
		expect((await aside.boundingBox())!.width).toBe(240);

		// The nav starts 24px below the title bar, under a Workspace label.
		const workspace = page.getByText('Workspace', { exact: true });
		expect((await workspace.boundingBox())!.y).toBeGreaterThanOrEqual(56 + 24);

		// Documentation and the theme switch sit at the bottom of the sidebar.
		const theme = page.getByRole('radiogroup', { name: 'Theme' });
		expect((await theme.boundingBox())!.y).toBeGreaterThan(600);
		await expect(page.getByRole('link', { name: 'Documentation' })).toBeVisible();
		await expect(page.locator('aside').getByText(/^checkship \d/)).toBeVisible();

		const main = page.locator('main');
		await expect(main).toHaveCSS('border-top-left-radius', '6px');
		await expectNoLines(page, 'header, aside, main, nav');

		await expect(page.locator('aside').getByRole('link', { name: 'Backups' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await shot(page, 'backups-shell');
	});

	test('the sidebar collapses to icons and remembers it', async ({ page }) => {
		await signIn(page);
		await page.getByRole('button', { name: 'Collapse sidebar' }).click();
		await expect(page.locator('aside')).toHaveCSS('width', '56px');

		await page.reload();
		await expect(page.locator('aside')).toHaveCSS('width', '56px');
		await page.getByRole('button', { name: 'Expand sidebar' }).click();
		await expect(page.locator('aside')).toHaveCSS('width', '240px');
	});

	test('the theme switch changes and keeps the theme', async ({ page }) => {
		await signIn(page);
		await expect(page.locator('html')).toHaveClass(/dark/);

		await page.getByRole('radio', { name: 'Light' }).click();
		await expect(page.locator('html')).not.toHaveClass(/dark/);
		await expect(page.getByRole('radio', { name: 'Light' })).toHaveAttribute(
			'aria-checked',
			'true'
		);
		await shot(page, 'backups-light');

		await page.reload();
		await expect(page.locator('html')).not.toHaveClass(/dark/);
	});

	test('the language menu lists the languages and switches to one', async ({ page }) => {
		await signIn(page);
		await page.getByRole('button', { name: 'Language: English' }).click();

		await expect(page.getByRole('menuitem', { name: /English/ })).toHaveAttribute(
			'aria-current',
			'true'
		);
		await shot(page, 'language-menu');

		await page.getByRole('menuitem', { name: /Français/ }).click();
		await expect(page.getByRole('button', { name: 'Langue : Français' })).toBeVisible();

		// Back to English for the other tests
		await page.getByRole('button', { name: 'Langue : Français' }).click();
		await page.getByRole('menuitem', { name: /English/ }).click();
		await expect(page.getByRole('button', { name: 'Language: English' })).toBeVisible();
	});

	test('the Overview, a page of ../web, opens from the sidebar and the logo', async ({ page }) => {
		await signIn(page);
		const overview = page.getByRole('heading', { level: 1, name: 'Your first deployment' });
		await page.locator('aside').getByRole('link', { name: 'Overview' }).click();
		await expect(page).toHaveURL(/\d\/$/);
		await expect(overview).toBeVisible();
		await page.goBack();
		await page.getByRole('banner').getByRole('link', { name: 'checkship' }).click();
		await expect(page).toHaveURL(/\d\/$/);
		await expect(overview).toBeVisible();
	});

	test('Settings, a page of ../web, opens from the sidebar and the account menu', async ({
		page
	}) => {
		await signIn(page);
		await page.locator('aside').getByRole('link', { name: 'Settings' }).click();
		await expect(page).toHaveURL(/\/settings\/$/);
		await page.goBack();
		await page.getByRole('button', { name: /^Account:/ }).click();
		await page.getByRole('menuitem', { name: 'API key for CI' }).click();
		await expect(page).toHaveURL(/\/settings\/#api-key$/);
		await expect(page.getByRole('region', { name: 'API key' })).toBeInViewport();
	});

	test('the account menu opens from the avatar and signs out', async ({ page }) => {
		await signIn(page);
		await page.getByRole('button', { name: `Account: ${ADMIN.email}` }).click();

		const menu = page.getByRole('menu');
		await expect(menu).toContainText(ADMIN.email);
		await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
		await expect(page.getByRole('menuitem', { name: 'API key for CI' })).toBeVisible();
		await shot(page, 'account-menu');

		await page.getByRole('menuitem', { name: 'Sign out' }).click();
		await expect(page).toHaveURL(/\/signin\//);
	});
});

test.describe('pages', () => {
	test.use({ viewport: { width: 1440, height: 900 } });

	test('recent applications: one opened in ../web shows in the sidebar', async ({ page }) => {
		await signIn(page);
		const { id: target } = await (
			await page.request.post('/api/v1/targets', {
				data: { name: 'recent-target', docker: { host: 'recent.e2e.invalid' } }
			})
		).json();
		const created = await page.request.post('/api/v1/apps', {
			data: { name: 'e2e-app', production: { target }, staging: { target } }
		});
		expect(created.ok()).toBe(true);
		const { id } = await created.json();

		await page.reload();
		await expect(page.getByText('Recent', { exact: true })).toHaveCount(0);
		await page.locator('aside').getByRole('link', { name: 'Applications' }).click();
		await expect(page).toHaveURL(/\/apps\/$/);
		await page.goto(`/apps/${id}/`);
		await expect(page.getByRole('heading', { level: 1, name: 'e2e-app' })).toBeVisible();
		await page.goto('/backups/');
		await expect(page.getByText('Recent', { exact: true })).toBeVisible();
		await page.locator('aside').getByRole('link', { name: 'e2e-app' }).click();
		await expect(page).toHaveURL(new RegExp(`/apps/${id}/$`));
	});

	test('pages fill the workspace: no max width, not centred', async ({ page }) => {
		await page.setViewportSize({ width: 1920, height: 1000 });
		await signIn(page);
		const main = (await page.locator('main').boundingBox())!;
		const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
		const action = (await page
			.getByRole('button', { name: 'Upload backup' })
			.first()
			.boundingBox())!;
		const scrollbar = await page
			.locator('main')
			.evaluate((e: HTMLElement) => e.offsetWidth - e.clientWidth);
		// 40px padding on every side from 1024px: the title starts at the left edge, the header
		// button ends at the right.
		expect(Math.round(title.x - main.x)).toBe(40);
		expect(Math.round(main.x + main.width - scrollbar - (action.x + action.width))).toBe(40);
		// And 40px above the header buttons.
		expect(Math.round(action.y - main.y)).toBe(40);
	});
});

test.describe('smaller screens', () => {
	test('tablet 834: icon sidebar, the menu button opens the full menu', async ({ page }) => {
		await page.setViewportSize({ width: 834, height: 1112 });
		await signIn(page);
		await expect(page.locator('aside')).toHaveCSS('width', '56px');

		await page.getByRole('button', { name: 'Open menu' }).click();
		const sheet = page.getByRole('dialog');
		await expect(sheet.getByText('Workspace')).toBeVisible();
		await expect(sheet.getByRole('radiogroup', { name: 'Theme' })).toBeVisible();
		await shot(page, 'tablet-menu');
	});

	test('phone 390: no sidebar, 44px menu button, 40px avatar, no sideways scroll', async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await signIn(page);
		await expect(page.locator('aside')).toBeHidden();

		const menu = page.getByRole('button', { name: 'Open menu' });
		expect((await menu.boundingBox())!.height).toBe(44);
		expect(
			(await page.getByRole('button', { name: `Account: ${ADMIN.email}` }).boundingBox())!.width
		).toBe(40);
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);
		await shot(page, 'phone');

		await menu.click();
		await page.getByRole('dialog').getByRole('link', { name: 'Targets' }).click();
		await expect(page).toHaveURL(/\/targets\/$/);
		await expect(page.getByRole('dialog')).toHaveCount(0);
	});
});
