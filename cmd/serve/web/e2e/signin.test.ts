import { expect, test, type Page } from '@playwright/test';
import { ADMIN, watchErrors } from './account';

/** Signing in, against the real Go server. */

const email = (page: Page) => page.getByLabel('Email');
const password = (page: Page) => page.getByLabel('Password', { exact: true });
const button = (page: Page) => page.getByRole('button', { name: 'Sign in' });

async function submit(page: Page, values = ADMIN) {
	await email(page).fill(values.email);
	await password(page).fill(values.password);
	await button(page).click();
}

test.describe('the page', () => {
	for (const [width, height] of [
		[1440, 900],
		[768, 1024],
		[320, 640]
	]) {
		test(`fits ${width} pixels, with a + on each of the four crossings`, async ({ page }) => {
			const errors = watchErrors(page);
			await page.setViewportSize({ width, height });
			await page.goto('/signin/');

			await expect(page).toHaveTitle('checkship - Sign in');
			await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sign in to checkship');
			await expect(email(page)).toBeFocused();
			await expect(email(page)).toHaveCSS('border-top-color', 'rgb(113, 113, 113)');
			for (const control of [email(page), password(page), button(page)]) {
				await expect(control).toHaveCSS('height', '44px');
			}

			const { overflow, offsets } = await page.evaluate(() => {
				const html = document.documentElement;
				const column = document.querySelector('.border-x')!.getBoundingClientRect();
				const band = document.querySelector('.border-y')!.getBoundingClientRect();
				// The center of the first and last pixel of each line.
				const xs = [column.left + 0.5, column.right - 0.5];
				const ys = [band.top + 0.5, band.bottom - 0.5];
				const near = (lines: number[], at: number) =>
					Math.min(...lines.map((line) => Math.abs(line - at)));
				const marks = [...document.querySelectorAll('svg[viewBox="0 0 13 13"]')];
				return {
					overflow: html.scrollWidth - html.clientWidth,
					offsets: marks.map((mark) => {
						const { left, top } = mark.getBoundingClientRect();
						return Math.max(near(xs, left + 6.5), near(ys, top + 6.5));
					})
				};
			});
			expect(overflow).toBeLessThanOrEqual(0);
			expect(offsets).toHaveLength(4);
			expect(Math.max(...offsets)).toBeLessThan(0.02);
			expect(errors).toEqual([]);
		});
	}

	test('is dark until someone picks a theme, even when the system is light', async ({
		browser
	}) => {
		const page = await browser.newPage({ colorScheme: 'light' });
		await page.goto('/signin/');
		await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(10, 10, 10)');

		for (const theme of ['light', 'system']) {
			await page.evaluate((value) => localStorage.setItem('mode-watcher-mode', value), theme);
			await page.reload();
			await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
		}
		await page.close();
	});

	test('is in French when that language was picked, and never shows English first', async ({
		page
	}) => {
		const errors = watchErrors(page);
		await page.addInitScript(() => localStorage.setItem('locale', 'fr'));
		// Without the scripts of the page, the reader would only have the English texts.
		await page.route('**/_next/static/**/*.js', async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 500));
			await route.continue();
		});
		await page.goto('/signin/', { waitUntil: 'commit' });
		await expect(page.locator('body')).toHaveCSS('opacity', '0');

		await expect(page.locator('body')).toHaveCSS('opacity', '1');
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Connexion à checkship');
		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
		await expect(page).toHaveTitle('checkship - Connexion');
		expect(errors).toEqual([]);
	});
});

test.describe('problems', () => {
	test('wrong credentials: one message, both fields marked, the values stay', async ({ page }) => {
		const errors = watchErrors(page);
		await page.goto('/signin/');
		const before = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
		await submit(page, { ...ADMIN, password: 'wrong' });

		await expect(page.locator('main [role="alert"]')).toHaveText('The email or password is wrong.');
		await expect(email(page)).toHaveAttribute('aria-invalid', 'true');
		await expect(password(page)).toHaveAttribute('aria-invalid', 'true');
		await expect(email(page)).toHaveValue(ADMIN.email);
		await expect(page).toHaveURL(/\/signin\/$/);
		// The message pushes the form down, not the title up.
		expect((await page.getByRole('heading', { level: 1 }).boundingBox())!.y).toBe(before.y);

		await password(page).press('a');
		await expect(page.locator('main [role="alert"]')).toHaveCount(0);
		await expect(email(page)).toHaveAttribute('aria-invalid', 'false');
		expect(errors).toEqual([]);
	});

	test('each field says what to change, until it is edited', async ({ page }) => {
		await page.goto('/signin/');
		await button(page).click();

		await expect(email(page)).toHaveAccessibleDescription(/^Enter a full email address/);
		await expect(password(page)).toHaveAccessibleDescription('Enter your password.');
		await expect(email(page)).toBeFocused();

		await email(page).fill('a');
		await expect(email(page)).toHaveAttribute('aria-invalid', 'false');
		await expect(password(page)).toHaveAttribute('aria-invalid', 'true');
	});

	test('a server that does not answer', async ({ page }) => {
		await page.goto('/signin/');
		await page.route('**/api/v1/sessions', (route) => route.abort());
		await submit(page);

		await expect(page.locator('main [role="alert"]')).toContainText("checkship didn't answer.");
		await expect(button(page)).toHaveAttribute('aria-busy', 'false');
	});
});

test.describe('signing in', () => {
	test('one request while busy, with the focus and the size of the button kept', async ({
		page
	}) => {
		let requests = 0;
		await page.route('**/api/v1/sessions', async (route) => {
			requests++;
			await new Promise((resolve) => setTimeout(resolve, 800));
			await route.continue();
		});
		await page.goto('/signin/');
		await email(page).fill(ADMIN.email);
		await password(page).fill(ADMIN.password);
		const before = await button(page).boundingBox();
		await button(page).focus();
		await page.keyboard.press('Enter');

		const busy = page.getByRole('button', { name: 'Signing in...' });
		await expect(busy).toHaveAttribute('aria-busy', 'true');
		await expect(busy).toBeFocused();
		expect(await busy.boundingBox()).toEqual(before);
		await expect(email(page)).toHaveAttribute('readonly', '');

		// Playwright won't press a button that says it is disabled. A person can.
		await busy.click({ force: true });
		await password(page).press('Enter');
		await expect(page).toHaveURL(/:\d+\/$/);
		expect(requests).toBe(1);
	});

	test('a protected page asks to sign in, then opens; signing out comes back here', async ({
		page
	}) => {
		const errors = watchErrors(page);
		await page.goto('/targets/');
		await expect(page).toHaveURL(/\/signin\/\?redirectTo=%2Ftargets%2F$/);
		await submit(page);
		await expect(page).toHaveURL(/:\d+\/targets\/$/);

		await page.getByRole('button', { name: `Account menu for ${ADMIN.email}` }).click();
		await page.getByRole('menuitem', { name: 'Sign out' }).click();
		await expect(page).toHaveURL(/:\d+\/signin\/$/);
		await expect(email(page)).toBeFocused();
		expect(errors).toEqual([]);
	});

	test('never leaves for another site', async ({ page }) => {
		await page.goto('/signin/?redirectTo=%2F%2Fexample.com%2F');
		await submit(page);
		await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/$/);
	});
});

test('five wrong passwords make the next try wait, whether the email exists or not', async ({
	page
}) => {
	await page.goto('/signin/');
	for (let tries = 0; tries < 5; tries++) {
		await submit(page, { email: 'nobody@example.com', password: `wrong ${tries}` });
		await expect(page.getByText('The email or password is wrong.')).toBeVisible();
	}
	await submit(page, { email: 'nobody@example.com', password: 'wrong' });
	await expect(page.getByText(/You can try again in (60|59|58) s/)).toBeVisible();
	await expect(password(page)).toHaveValue('wrong');
	// It counts down, and nothing is sent meanwhile.
	await expect(page.getByText(/You can try again in 5[0-7] s/)).toBeVisible();
	let sent = 0;
	page.on('request', () => sent++);
	await button(page).click();
	expect(sent).toBe(0);
});
