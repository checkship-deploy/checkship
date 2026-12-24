import { expect, test, type Browser, type Page } from '@playwright/test';
import { ADMIN, openSignedIn, watchErrors } from './account';

/** Settings and the app shell around it, against the real Go server. */

const section = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const choose = (page: Page, group: string, option: string) =>
	page
		.getByRole('radiogroup', { name: group, exact: true })
		.getByRole('radio', { name: option, exact: true })
		.check();
const html = (page: Page) => page.locator('html');

/** Someone else, or the same person on another computer. */
async function otherDevice(browser: Browser, path = '/settings/') {
	const context = await browser.newContext({
		userAgent:
			'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1'
	});
	const page = await context.newPage();
	await openSignedIn(page, path);
	return page;
}

test.describe('the shell', () => {
	for (const width of [1440, 768, 390, 320]) {
		for (const locale of ['en', 'fr']) {
			test(`fits ${width} pixels in ${locale}`, async ({ page }) => {
				const errors = watchErrors(page);
				await page.setViewportSize({ width, height: 900 });
				await openSignedIn(page, '/settings/');
				await page.evaluate((value) => localStorage.setItem('locale', value), locale);
				await page.reload();
				await expect(html(page)).toHaveAttribute('lang', locale);
				await expect(page.locator('#about')).toBeVisible();
				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth
				);
				// Less is fine: that is the place kept for the scrollbar.
				expect(overflow).toBeLessThanOrEqual(0);
				expect(errors).toEqual([]);
			});
		}
	}

	test('every + sits on the line of the sidebar and of its section', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		await expect(section(page, 'About')).toBeVisible();
		const offsets = await page.evaluate(() => {
			const side = document.querySelector('.border-r')!.getBoundingClientRect().right - 0.5;
			return [...document.querySelectorAll('main > * > svg.guide-mark')].map((mark) => {
				const box = mark.getBoundingClientRect();
				const line = mark.parentElement!.getBoundingClientRect().bottom - 0.5;
				return [box.left + 6.5 - side, box.top + 6.5 - line];
			});
		});
		expect(offsets.length).toBe(9);
		for (const [x, y] of offsets) {
			expect(Math.abs(x)).toBeLessThan(0.02);
			expect(Math.abs(y)).toBeLessThan(0.02);
		}
	});

	test('the sidebar closes, stays closed, and names its icons', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		await page.getByRole('button', { name: 'Collapse sidebar' }).click();
		await expect(page.locator('.border-r').first()).toHaveCSS('width', '64px');
		await page.getByRole('link', { name: 'Backups' }).focus();
		await expect(page.getByRole('tooltip', { name: 'Backups' })).toBeVisible();
		// The pages in ../front follow.
		await page.goto('/apps/');
		await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
		await page.goto('/settings/');
		await page.getByRole('button', { name: 'Expand sidebar' }).click();
		await expect(page.locator('.border-r').first()).toHaveCSS('width', '248px');
	});

	test('phones open the navigation from a button', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await openSignedIn(page, '/settings/');
		const navigation = page.getByRole('navigation', { name: 'Main' });
		await expect(navigation).toBeHidden();
		await page.getByRole('button', { name: 'Open menu' }).click();
		await expect(navigation.getByRole('link', { name: 'Settings' })).toHaveAttribute(
			'aria-current',
			'page'
		);
		await navigation.getByRole('link', { name: 'Jobs' }).click();
		await expect(page).toHaveURL(/\/jobs\//);
	});

	test('the account menu changes the theme and language, and signs out', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		await page.getByRole('button', { name: `Account menu for ${ADMIN.email}` }).click();
		await page.getByRole('menuitemradio', { name: 'Light' }).click();
		await expect(html(page)).toHaveAttribute('data-theme', 'light');
		await page.getByRole('menuitemradio', { name: 'Français' }).click();
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Réglages');
		await page.getByRole('menuitemradio', { name: 'English' }).click();

		await page.route('**/api/v1/session', (route) => route.abort());
		await page.getByRole('menuitem', { name: 'Sign out' }).click();
		await expect(page.getByText("checkship didn't answer. You are still signed in.")).toBeVisible();
		await page.unroute('**/api/v1/session');
		await page.getByRole('menuitem', { name: 'Sign out' }).click();
		await expect(page).toHaveURL(/\/signin\/$/);
	});

	test('a server that does not answer, then does', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		await page.route('**/api/v1/profile', (route) => route.abort());
		await page.reload();
		await expect(page.getByRole('heading', { name: "Settings didn't load" })).toBeVisible();
		await page.unroute('**/api/v1/profile');
		await page.getByRole('button', { name: 'Try again' }).click();
		await expect(section(page, 'Email')).toBeVisible();
	});

	test('the former address of the profile still works', async ({ page }) => {
		await openSignedIn(page, '/profile/');
		await expect(page).toHaveURL(/\/settings\/$/);
	});
});

test.describe('appearance', () => {
	test('each choice applies at once and is still there after a reload', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		for (const [group, option, name, value] of [
			['Contrast', 'High', 'contrast', 'high'],
			['Text size', 'Larger', 'text', 'larger'],
			['Font', 'Legible', 'font', 'legible'],
			['Link underlines', 'Always', 'links', 'always'],
			['Density', 'Compact', 'density', 'compact'],
			['Page width', 'Centered', 'width', 'centered'],
			['Sidebar', 'Collapsed', 'sidebar', 'collapsed'],
			['Guide marks', 'Hidden', 'marks', 'hidden'],
			['Motion', 'Reduced', 'motion', 'reduced'],
			['Cursor on buttons', 'Hand', 'cursor', 'hand'],
			['Dates', 'Exact', 'dates', 'exact'],
			['Theme', 'Light', 'theme', 'light']
		]) {
			await choose(page, group, option);
			await expect(html(page)).toHaveAttribute(`data-${name}`, value);
		}
		await page.reload();
		await expect(page.getByText('12 changed')).toBeVisible();
		await expect(html(page)).toHaveCSS('font-size', '20px');
		await expect(page.locator('body')).toHaveCSS('font-family', /^"Atkinson Hyperlegible Next/);
		await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
		await expect(page.locator('main svg.guide-mark').first()).toBeHidden();
		await expect(page.getByRole('button', { name: 'Save email' })).toHaveCSS('cursor', 'pointer');

		await page.getByRole('button', { name: 'Dates: Back to Relative' }).click();
		await expect(page.getByText('11 changed')).toBeVisible();
		await expect(
			page.getByRole('radiogroup', { name: 'Dates' }).getByRole('radio', { name: 'Relative' })
		).toBeFocused();
	});

	test('a starting point, then undo and reset', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		await choose(page, 'Dates', 'Exact');
		await page.getByRole('button', { name: 'Use: Easier to read' }).click();
		await expect(html(page)).toHaveAttribute('data-contrast', 'high');
		await expect(html(page)).toHaveAttribute('data-dates', 'relative');
		await page.getByRole('button', { name: 'Undo' }).click();
		await expect(html(page)).toHaveAttribute('data-contrast', 'system');
		await expect(html(page)).toHaveAttribute('data-dates', 'exact');
		await page.getByRole('button', { name: 'Reset appearance' }).click();
		await expect(html(page)).toHaveAttribute('data-dates', 'relative');
		await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused();
	});

	test('each theme card shows its own theme', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		const background = (name: string) =>
			page
				.locator('label', { has: page.getByRole('radio', { name, exact: true }) })
				.locator('svg.palette > path')
				.first()
				.evaluate((path) => getComputedStyle(path).fill);
		const cards = section(page, 'Appearance').getByRole('radiogroup', { name: 'Theme' });
		await expect(cards).toBeVisible();
		expect(await background('Dark')).toBe('rgb(10, 10, 10)');
		expect(await background('Light')).toBe('rgb(255, 255, 255)');
	});

	test('the computer can ask for less motion and more contrast', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' });
		await openSignedIn(page, '/settings/');
		await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
		// A button that stays busy: this request is never answered.
		await page.route('**/api/v1/profile/key', () => {});
		const area = section(page, 'API key');
		await area.getByRole('button', { name: 'Regenerate' }).click();
		await area.getByRole('button', { name: 'Regenerate key' }).click();
		const dot = area.locator('[aria-busy=true] .dot-wave').first();
		await expect(dot).toHaveCSS('animation-name', 'none');
		await choose(page, 'Motion', 'Full');
		await expect(dot).toHaveCSS('animation-name', 'dot-wave');
		await choose(page, 'Contrast', 'Standard');
		await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(10, 10, 10)');
	});
});

test('search shows only what matches, and keeps what was typed in a form', async ({ page }) => {
	await openSignedIn(page, '/settings/');
	await page.getByLabel('New password', { exact: true }).fill('typed before');
	await page.getByRole('heading', { level: 1 }).click();
	await page.keyboard.press('/');
	const search = page.getByLabel('Search settings');
	await expect(search).toBeFocused();

	await search.fill('dyslexia');
	await expect(page.getByText('1 of 7 sections match')).toBeVisible();
	await expect(page.getByRole('radiogroup', { name: 'Font' })).toBeVisible();
	await expect(page.getByRole('radiogroup', { name: 'Density' })).toBeHidden();
	await expect(section(page, 'Password')).toBeHidden();

	await search.fill('nothing like it');
	await expect(page.getByText('No setting matches "nothing like it".')).toBeVisible();
	await page.getByRole('button', { name: 'Clear search' }).click();
	await expect(search).toBeFocused();
	await expect(page.getByLabel('New password', { exact: true })).toHaveValue('typed before');
});

test('a section in the address stays in view when a long list of devices arrives', async ({
	page
}) => {
	await page.route('**/api/v1/sessions', async (route) => {
		if (route.request().method() !== 'GET') return route.continue();
		const response = await route.fetch();
		const [device] = await response.json();
		await route.fulfill({
			response,
			json: Array.from({ length: 20 }, (_, index) => ({
				...device,
				id: `${index}`,
				is_current: !index
			}))
		});
	});
	await openSignedIn(page, '/settings/#api-key');

	await expect(page.locator('#devices li')).toHaveCount(20);
	await expect(page.getByRole('region', { name: 'API key' })).toBeInViewport();
});

test('the bar goes to a section and follows the page', async ({ page }) => {
	await openSignedIn(page, '/settings/#devices');
	const bar = page.getByRole('navigation', { name: 'On this page' });
	await expect(section(page, 'Devices')).toBeInViewport();
	await bar.getByRole('link', { name: 'About' }).click();
	await expect(bar.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'true');
	await expect(section(page, 'About')).toBeInViewport();
	await page.mouse.move(700, 500);
	await page.mouse.wheel(0, -20_000);
	await expect(bar.getByRole('link', { name: 'Appearance' })).toHaveAttribute(
		'aria-current',
		'true'
	);
});

test.describe('the account', () => {
	test('a new email needs the current password', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		const form = section(page, 'Email');
		const save = form.getByRole('button', { name: 'Save email' });
		const current = form.getByLabel('Current password', { exact: true });
		await expect(current).toBeHidden();

		const change = async (email: string) => {
			await form.getByLabel('Email', { exact: true }).fill(email);
			await save.click();
			await expect(form.getByText('Enter your current password.')).toBeVisible();
			await expect(current).toBeFocused();
			await current.fill('wrong');
			await save.click();
			await expect(form.getByText("That isn't your current password.")).toBeVisible();
			await current.fill(ADMIN.password);
			await save.click();
			await expect(form.getByText('Email saved.')).toBeVisible();
			await expect(page.getByRole('button', { name: `Account menu for ${email}` })).toBeVisible();
		};
		await change('someone@example.com');
		await change(ADMIN.email);

		await form.getByLabel('Email', { exact: true }).fill('nope');
		await current.fill(ADMIN.password);
		await save.click();
		await expect(form.getByText('Enter a full email address')).toBeVisible();
	});

	test('a new password follows the rules and signs the other devices out', async ({
		page,
		browser
	}) => {
		const phone = await otherDevice(browser);
		await openSignedIn(page, '/settings/');
		const form = section(page, 'Password');
		const current = form.getByLabel('Current password', { exact: true });
		const next = form.getByLabel('New password', { exact: true });
		const save = form.getByRole('button', { name: 'Change password' });

		await current.fill(ADMIN.password);
		for (const [password, problem] of [
			['too short', 'Use at least 15 characters.'],
			['a'.repeat(80), 'Use a shorter one'],
			[ADMIN.password, 'This is the password you have now.'],
			[ADMIN.email.toUpperCase(), "Don't use your email as the password."]
		]) {
			await next.fill(password);
			await save.click();
			await expect(form.getByText(problem)).toBeVisible();
			await expect(next).toBeFocused();
		}

		const other = 'seven slow paper boats';
		await next.fill(other);
		await expect(form.getByText('Long enough')).toBeVisible();
		await save.click();
		await expect(form.getByText('Password changed.')).toBeVisible();
		await expect(section(page, 'Devices').getByRole('listitem')).toHaveCount(1);

		// The phone notices by itself, and says why.
		await expect(phone).toHaveURL(/signin/, { timeout: 15_000 });
		await expect(phone.getByText('This device was signed out.')).toBeVisible();

		// Back to the first one, for the other tests.
		await current.fill(other);
		await next.fill(ADMIN.password);
		await save.click();
		await expect(form.getByText('Password changed.')).toBeVisible();
	});

	test('five wrong current passwords make the next try wait', async ({ page }) => {
		await openSignedIn(page, '/settings/');
		const form = section(page, 'Password');
		const save = form.getByRole('button', { name: 'Change password' });
		await form.getByLabel('New password', { exact: true }).fill('seven slow paper boats');
		for (let tries = 0; tries < 5; tries++) {
			await form.getByLabel('Current password', { exact: true }).fill(`wrong ${tries}`);
			await save.click();
			await expect(form.getByText("That isn't your current password.")).toBeVisible();
		}
		await form.getByLabel('Current password', { exact: true }).fill(ADMIN.password);
		await save.click();
		await expect(form.getByText(/You can try again in \d+ s/)).toBeVisible();
		await expect(form.getByLabel('New password', { exact: true })).toHaveValue(
			'seven slow paper boats'
		);
	});

	test('devices are listed and signed out, one or all', async ({ page, browser }) => {
		await openSignedIn(page, '/settings/');
		await page.request.delete('/api/v1/sessions');
		// One on a page of ../front: it has to notice too.
		const phone = await otherDevice(browser, '/apps/');
		await page.reload();

		const devices = section(page, 'Devices');
		await expect(devices.getByRole('listitem').first()).toContainText('This device');
		const signOut = devices.getByRole('button', { name: 'Sign out: Safari on iPhone' });
		await signOut.click();
		await expect(devices.getByRole('button', { name: 'Cancel' })).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(signOut).toBeFocused();
		await signOut.click();
		await devices.getByRole('button', { name: 'Sign out device' }).click();
		await expect(devices.getByText('Safari on iPhone is signed out.')).toBeVisible();
		await expect(phone).toHaveURL(/signin.*apps/, { timeout: 15_000 });
		await expect(phone.getByText('This device was signed out.')).toBeVisible();

		await otherDevice(browser);
		await otherDevice(browser);
		await page.reload();
		await devices.getByRole('button', { name: 'Sign out all others' }).click();
		await expect(devices.getByText('2 devices are signed out right away.')).toBeVisible();
		await devices.getByRole('button', { name: 'Sign out the others' }).click();
		await expect(devices.getByText('Every other device is signed out.')).toBeVisible();
		await expect(devices.getByRole('listitem')).toHaveCount(1);
	});

	test('the API key is hidden, copied and made again', async ({ page, context }) => {
		await context.grantPermissions(['clipboard-read', 'clipboard-write']);
		await openSignedIn(page, '/settings/');
		const readKey = async () =>
			(await (await page.request.get('/api/v1/profile')).json()).api_key as string;
		const before = await readKey();
		const area = section(page, 'API key');

		await expect(area.getByText(before)).toHaveCount(0);
		await area.getByRole('button', { name: 'Show the key' }).click();
		await expect(area.getByText(before)).toBeVisible();
		await area.getByRole('button', { name: 'Copy the key' }).click();
		expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(before);

		await area.getByRole('button', { name: 'Regenerate' }).click();
		await area.getByRole('button', { name: 'Regenerate key' }).click();
		await expect(area.getByText('New key ready.')).toBeVisible();
		const after = await readKey();
		expect(after).not.toBe(before);
		await expect(area.getByText(after)).toBeVisible();
	});
});
