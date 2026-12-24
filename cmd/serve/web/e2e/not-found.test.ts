import { expect, test } from '@playwright/test';

/** Addresses that belong to no page, in this build or in ../front. */

for (const address of ['/nope', '/apps/some-id/nope/']) {
	test(`${address} is not found, with a way back`, async ({ page }) => {
		const response = await page.goto(address);
		expect(response?.status()).toBe(404);
		await expect(page).toHaveTitle('checkship - Page not found');
		await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');

		await page.getByRole('link', { name: 'Go to the overview' }).click();
		await expect(page).toHaveURL(/\/signin\/\?redirectTo=%2F$|\/signin\/$/);
	});
}

test('is in French and light when those were picked', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem('locale', 'fr');
		localStorage.setItem('mode-watcher-mode', 'light');
	});
	await page.goto('/nope');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable');
	await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});
