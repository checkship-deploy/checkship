import { expect, type Page } from '@playwright/test';

/** The first account of the server that playwright.config.ts starts. */
export const ADMIN = { email: 'admin@example.com', password: 'four quiet river stones' };

/** Opens a page that needs an account, by signing in. */
export async function openSignedIn(page: Page, path: string) {
	await page.goto(`/signin/?redirectTo=${encodeURIComponent(path)}`);
	await page.getByLabel('Email').fill(ADMIN.email);
	await page.getByLabel('Password', { exact: true }).fill(ADMIN.password);
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).not.toHaveURL(/signin/);
}

/** Fails on uncaught errors and hydration problems. A refused API call is expected. */
export function watchErrors(page: Page) {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
			errors.push(message.text());
		}
	});
	return errors;
}
