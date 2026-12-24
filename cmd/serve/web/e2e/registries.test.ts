import { expect, test } from '@playwright/test';
import { openSignedIn, watchErrors } from './account';

/** Registries against the real Go server. */

test('create one, change it, delete it', async ({ page }) => {
	const errors = watchErrors(page);
	await openSignedIn(page, '/settings/');
	// Without any, the page is one invitation to add the first.
	const office = { name: 'Office', url: 'https://registry.e2e.invalid' };
	expect((await page.request.post('/api/v1/registries', { data: office })).ok()).toBe(true);
	await page.goto('/registries/');
	const main = page.locator('main');
	await main.getByRole('link', { name: 'GitHub' }).click();
	await expect(page).toHaveURL(/\/registries\/new\/\?kind=github$/);

	// The choice fills in the address, and says how to get a token.
	await expect(main.getByLabel('Address')).toHaveValue('https://ghcr.io');
	await expect(main.getByText('read:packages')).toBeVisible();
	await main.getByLabel('Name', { exact: true }).fill('e2e registry');
	await main.getByLabel('User name').fill('e2e-bot');
	await main.getByLabel('Password or token', { exact: true }).fill('not-a-real-token');
	await main.getByRole('button', { name: 'Create registry' }).click();
	await expect(page).toHaveURL(/\/registries\/(?!new)[\w-]+\/$/);
	await expect(page.getByText('Created. Deployments can use it now.')).toBeVisible();
	await expect(main.getByRole('heading', { level: 1 })).toHaveText('e2e registry');
	expect(await page.content()).not.toContain('not-a-real-token');

	// The old address of its form opens the same page.
	const address = page.url();
	await page.goto(`${address}edit/`);
	await expect(page).toHaveURL(address);

	// Another user name keeps the saved token.
	await main.getByRole('button', { name: 'Change: Sign-in' }).click();
	await main.getByLabel('User name').fill('other-bot');
	await main.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(main.getByText('other-bot, the token is saved and never shown')).toBeVisible();

	await main.getByRole('button', { name: 'Delete: Delete this registry' }).click();
	const typed = main.getByRole('textbox', { name: 'Type e2e registry to confirm' });
	await expect(typed).toBeFocused();
	await typed.fill('e2e registry');
	// The page of the deleted one must not flash on the way.
	await page.evaluate(() => {
		new MutationObserver(() => {
			if (document.body.innerText.includes('Registry not found')) document.title = 'flashed';
		}).observe(document.body, { childList: true, subtree: true, characterData: true });
	});
	await main.getByRole('button', { name: 'Delete registry' }).click();
	await expect(page).toHaveURL(/\/registries\/$/);
	await expect(page.getByText('e2e registry is deleted.')).toBeVisible();
	expect(await page.title()).not.toBe('flashed');
	expect(errors).toEqual([]);
});

test('a refused address is shown at its field', async ({ page }) => {
	await openSignedIn(page, '/registries/new/');
	const main = page.locator('main');
	await main.getByRole('radio', { name: 'Other' }).check();
	await main.getByLabel('Name', { exact: true }).fill('Office');
	await main.getByLabel('Address').fill('not an address');
	await main.getByRole('checkbox', { name: 'It needs a sign-in' }).uncheck();
	await main.getByRole('button', { name: 'Create registry' }).click();
	await expect(main.getByLabel('Address')).toBeFocused();
	await expect(main.getByLabel('Address')).toHaveAttribute('aria-invalid', 'true');

	await page.goto('/registries/no-such-registry/');
	await expect(page.getByRole('heading', { name: 'Registry not found' })).toBeVisible();
});
