import { expect, test, type Page } from '@playwright/test';
import { ADMIN, openSignedIn, watchErrors } from './account';
import { withWorld } from './backups-world';

/**
 * The Backups pages. The first tests are against the real server, the others have a made-up month
 * of backups (backups-world.ts).
 */

const main = (page: Page) => page.locator('main');
const block = (page: Page, name: string) => main(page).getByRole('region', { name, exact: true });
const title = (page: Page) => main(page).getByRole('heading', { level: 1 });

/** Signs in without the form, and starts with the page that was asked for. */
async function signIn(page: Page, settings: Record<string, string> = {}) {
	await page.addInitScript((all) => {
		for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
	}, settings);
	const session = await page.request.post('/api/v1/sessions', { data: ADMIN });
	expect(session.ok()).toBe(true);
}

test.describe('with the real server', () => {
	test('the pages come from this build, also with an ID in the address', async ({ page }) => {
		const errors = watchErrors(page);
		// The other files leave applications there, on a target that never says what they keep.
		await page.route('**/api/v1/apps', (route) => route.fulfill({ json: [] }));
		await openSignedIn(page, '/backups/');
		await expect(title(page)).toHaveText('Nothing to back up yet');
		await main(page).getByRole('link', { name: 'Upload a backup' }).click();
		await expect(title(page)).toHaveText('Upload a backup');
		await page.goto('/backups/storage');
		await expect(page).toHaveURL(/\/backups\/storage\/$/);
		await expect(block(page, 'If something is lost')).toBeVisible();
		for (const path of ['/backups/nope/', '/backups/nope/restore/']) {
			await page.goto(path);
			await expect(title(page)).toHaveText('Backup not found');
		}
		expect(errors).toEqual([]);
	});

	test('a storage that does not answer is not saved', async ({ page }) => {
		const before = await (await signInAnd(page, '/api/v1/backup-storage')).json();
		await page.goto('/backups/storage/');
		await main(page)
			.getByRole('button', { name: /: Where backups go$/ })
			.click();
		await main(page)
			.getByRole('radio', { name: /^S3 storage/ })
			.check();
		// Nothing listens there.
		await main(page).getByLabel('Endpoint').fill('127.0.0.1:1');
		await main(page).getByLabel('Access key').fill('test');
		await main(page).getByLabel('Secret key', { exact: true }).fill('test');
		await main(page).getByRole('checkbox', { name: 'Use HTTPS' }).uncheck();
		await expect(main(page).getByText('Keys and backups travel in clear.')).toBeVisible();

		for (const name of ['Test it', 'Save']) {
			await main(page).getByRole('button', { name, exact: true }).click();
			await expect(main(page).getByRole('alert')).toHaveText(
				/The storage didn’t answer\. Check that it is on/,
				{ timeout: 30_000 }
			);
			await main(page).getByLabel('Bucket', { exact: true }).fill(`another-${name.length}`);
			await expect(main(page).getByRole('alert')).toHaveCount(0);
		}
		const after = await (await page.request.get('/api/v1/backup-storage')).json();
		expect({ mode: after.mode, bucket: after.bucket }).toEqual({
			mode: before.mode,
			bucket: before.bucket
		});
	});

	test('a file that is no backup is refused, and nothing is added', async ({ page }) => {
		await signIn(page);
		const target = await page.request.post('/api/v1/targets', {
			data: { name: 'e2e-backups', docker: { host: 'backups.e2e.invalid', user: 'e2e' } }
		});
		const { id } = await target.json();
		const app = await page.request.post('/api/v1/apps', {
			data: { name: 'e2e-backups', production: { target: id }, staging: { target: id } }
		});
		expect(app.ok()).toBe(true);
		await page.goto('/backups/upload/');
		const file = (name: string) => ({
			name,
			mimeType: 'application/gzip',
			buffer: Buffer.from('not an archive')
		});
		const field = main(page).locator('input[type=file]');
		await field.setInputFiles(file('photo.zip'));
		await main(page).getByRole('button', { name: 'Upload', exact: true }).click();
		await expect(main(page).getByText('This is not a backup.')).toBeVisible();
		await expect(main(page).getByText('Choose the application it belongs to.')).toBeVisible();

		await main(page)
			.getByRole('button', { name: /remove/i })
			.click();
		await field.setInputFiles(file('backup.tar.gz'));
		await main(page).getByLabel('Belongs to').selectOption({ label: 'e2e-backups' });
		await expect(main(page).getByText('This is not a backup.')).toHaveCount(0);
		await main(page).getByRole('button', { name: 'Upload', exact: true }).click();
		await expect(main(page).getByText('This is not a backup.')).toBeVisible();
		const all = await (await page.request.get('/api/v1/backups')).json();
		expect(all).toEqual([]);
	});
});

async function signInAnd(page: Page, path: string) {
	await signIn(page);
	return page.request.get(path);
}

test('says how far back each environment can go, and backs one up in place', async ({ page }) => {
	const errors = watchErrors(page);
	await signIn(page);
	const world = await withWorld(page);
	await page.goto('/backups/');
	const reach = block(page, 'How far back you can go');
	await expect(reach.getByText('3 of 6')).toBeVisible();
	const rows = reach.getByRole('listitem');
	await expect(rows).toHaveCount(6);
	// What needs it most is first.
	await expect(rows.first()).toContainText('Never backed up');
	await expect(rows.last()).toContainText('orders-db');
	await expect(main(page).getByText(/\blive\b/i)).toHaveCount(0);
	await expect(main(page).getByRole('button', { name: /refresh|reload/i })).toHaveCount(0);

	const ask = reach.getByRole('button', { name: 'Back up blog, Production' });
	await ask.click();
	const question = reach.getByRole('group', { name: /^Backs up every volume of blog/ });
	await expect(question.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(question).toHaveCount(0);
	expect(world.sent).toEqual([]);

	await ask.click();
	await question.getByRole('button', { name: 'Back up now' }).click();
	await expect(rows.filter({ hasText: 'blog' })).toContainText('Waiting');
	expect(world.sent).toEqual([
		{
			call: 'POST /apps/app-blog/backups',
			body: { environment: 'production', volumes: [], stop_containers: true }
		}
	]);

	// It runs and ends without anyone touching the page.
	const made = world.backups.at(-1)!;
	const now = block(page, 'Now');
	Object.assign(made, { status: 'running', step: 'copying' });
	await expect(now).toContainText('blog', { timeout: 10_000 });
	await expect(rows.filter({ hasText: 'blog' })).toContainText(/Copying, \d+ s/);
	Object.assign(made, { status: 'succeeded', took: 3, size: 4_000_000 });
	await expect(reach.getByText('4 of 6')).toBeVisible({ timeout: 10_000 });
	await expect(now).toContainText('Nothing runs. This was the latest.');
	expect(errors).toEqual([]);
});

test('says what needs attention, and why', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	await page.goto('/backups/');
	const list = block(page, 'Needs attention').getByRole('listitem');
	await expect(list).toHaveCount(2);
	await expect(list.first()).toContainText('The last backup of wiki in production failed');
	await expect(list.last()).toContainText('1 backup is only on this server');
	await list.last().getByRole('button', { name: 'Send again' }).click();
	await expect.poll(() => world.sent.map(({ call }) => call)).toHaveLength(1);
	expect(world.sent[0].call).toMatch(/^POST \/backups\/backup-\d+\/store$/);

	world.refuse = () => ({ code: 'backup_not_retryable' });
	await list.first().getByRole('button', { name: 'Try again' }).click();
	await expect(list.first().getByRole('alert')).toContainText('It is already on its way');

	world.storage.problem = 'storage_credentials_refused';
	await page.reload();
	await expect(list.first()).toContainText('The storage can’t be reached');
	await expect(main(page).getByRole('link', { name: /^Storage\s*not reachable$/ })).toBeVisible();
	await list.first().getByRole('link', { name: 'See why' }).click();
	await expect(main(page)).toContainText(
		'The storage refused the access key or its secret. Copy both again from your provider.'
	);
});

test('a target that does not answer is said, not hidden', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	// The first one has backups, so it is known to keep something. The other one is not.
	world.volumes['orders-db'] = undefined;
	world.volumes.blog = undefined;
	await page.goto('/backups/');
	const reach = block(page, 'How far back you can go');
	await expect(reach).toContainText('1 environment is missing here: its target didn’t answer.', {
		timeout: 15_000
	});
	await expect(reach.getByRole('listitem').filter({ hasText: 'orders-db' })).toBeVisible();
	await expect(reach.getByRole('listitem').filter({ hasText: 'blog' })).toHaveCount(0);
});

test('the first backup, and nothing to back up', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	world.backups = [];
	Object.assign(world.storage, { id: '', mode: 'local', bucket: '' });
	await page.goto('/backups/');
	await expect(title(page)).toHaveText('Your first backup');
	await expect(main(page).getByRole('link', { name: 'Set up storage' })).toHaveAttribute(
		'href',
		'/backups/storage/'
	);
	Object.assign(world.storage, { id: 'storage-now', mode: 'external', bucket: 'copies' });
	await page.reload();
	await expect(main(page).getByRole('link', { name: 'New backup' })).toBeVisible();
	world.volumes = Object.fromEntries(Object.keys(world.volumes).map((app) => [app, []]));
	await page.reload();
	await expect(title(page)).toHaveText('Nothing to back up yet');
});

test('the list keeps its filters in the address', async ({ page }) => {
	await signIn(page);
	await withWorld(page);
	await page.goto('/backups/all/?state=failed');
	const rows = main(page).locator('section li');
	await expect(rows).toHaveCount(2);
	await main(page).getByLabel('Application').selectOption({ label: 'orders-db' });
	await expect(rows).toHaveCount(1);
	await expect(rows).toContainText('The target didn’t answer');
	await expect(page).toHaveURL(/\?app=app-orders-db&state=failed$/);
	await page.reload();
	await expect(rows).toHaveCount(1);
	await main(page).getByRole('textbox', { name: 'Search backups' }).fill('nothing like it');
	await expect(main(page).getByText('No backup fits')).toBeVisible();
	await main(page).getByRole('button', { name: 'Clear filters' }).click();
	await expect(page).toHaveURL(/\/all\/$/);
	await expect(rows).toHaveCount(30);
	await main(page).getByRole('button', { name: 'Show older' }).click();
	await expect(rows).toHaveCount(41);
	await expect(main(page).getByText('That is all of them.')).toBeVisible();
	await main(page).getByRole('textbox', { name: 'Search backups' }).fill('old-blog');
	await expect(rows).toHaveCount(1);
	await expect(rows).toContainText('(deleted)');
});

test('a backup is deleted from the list, after a question in its place', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	await page.goto('/backups/all/?q=old-blog');
	const rows = main(page).locator('section li');
	await rows.getByRole('button', { name: /old-blog/ }).click();
	await expect(page.getByRole('menuitem')).toHaveText(['Open', 'Restore', 'Download', 'Delete']);
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await expect(rows).toContainText('here and in storage. This can’t be undone.');
	await expect(rows).toContainText('It is the only good one of production.');
	await expect(rows.getByRole('button', { name: 'Cancel' })).toBeFocused();

	world.refuse = () => ({ code: 'storage_unreachable' });
	await rows.getByRole('button', { name: 'Delete backup' }).click();
	await expect(rows.getByRole('alert')).toContainText('The backup is still there.');

	world.refuse = () => {
		world.backups = world.backups.filter(({ app }) => app !== 'old-blog');
		return undefined;
	};
	await rows.getByRole('button', { name: 'Delete backup' }).click();
	await expect(main(page).getByText('The backup is deleted.')).toBeVisible();
	await expect(rows).toHaveCount(0);
	expect(world.sent.at(-1)!.call).toMatch(/^DELETE \/backups\/backup-\d+$/);
});

test('a download is a file of the server', async ({ page }) => {
	await signIn(page);
	await withWorld(page);
	await page.goto('/backups/backup-1/');
	const file = page.waitForEvent('download');
	await main(page).getByRole('link', { name: 'Download' }).click();
	expect((await file).url()).toMatch(/\/api\/v1\/backups\/backup-1\/download$/);
	await expect(title(page)).toHaveText('orders-db');
});

test('one backup says where it is, what it holds and what is around it', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	const own = world.backups.filter(({ app }) => app === 'orders-db');
	const at = own.length - 2;
	await page.goto(`/backups/${own[at].id}/`);
	await expect(title(page)).toHaveText('orders-db');
	await expect(main(page).getByRole('list', { name: 'The way it went' })).toContainText(
		/Frankfurt.*Copied and checked.*A copy is here.*In storage/
	);
	await expect(block(page, 'What it holds')).toContainText('postgres-data');
	await expect(main(page).getByText('It holds the data, not the password.')).toBeVisible();
	const around = block(page, 'Before and after it');
	await around.getByRole('link', { name: 'Newer' }).click();
	await expect(page).toHaveURL(new RegExp(`/${own[at + 1].id}/$`));
	await expect(around).toContainText('This is the newest');
	await expect(around.getByRole('button', { name: 'Newer' })).toBeDisabled();

	// From before there was a storage.
	Object.assign(own[1], { local: true, stored: false });
	await page.goto(`/backups/${own[1].id}/`);
	await expect(main(page)).toContainText('It was never sent to the storage.');
	await main(page).getByRole('button', { name: 'Send to storage' }).click();
	await expect.poll(() => world.sent.at(-1)?.call).toBe(`POST /backups/${own[1].id}/store`);

	// Kept in a place that is not used any more.
	own[0].storage = 'storage-before';
	world.storage.former = [
		{ id: 'storage-before', mode: 'external', target_id: null, copies: 1, error_code: null }
	];
	await page.goto(`/backups/${own[0].id}/`);
	await expect(main(page)).toContainText('This backup is still in the storage used before.');
	world.storage.former = [];
	own[0].local = false;
	await page.reload();
	await expect(main(page)).toContainText('in a storage that checkship no longer knows');
});

test('a failed backup says what to do', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	const { id } = world.backups.findLast(({ app }) => app === 'wiki')!;
	await page.goto(`/backups/${id}/`);
	await expect(block(page, 'What to do')).toContainText(
		'A volume could not be copied' // And how to help it.
	);
	await expect(main(page).getByRole('link', { name: 'Restore' })).toHaveCount(0);
	await main(page).getByRole('button', { name: 'Try again' }).click();
	await expect.poll(() => world.sent[0]?.call).toBe(`POST /backups/${id}/retry`);

	Object.assign(
		world.backups.find((one) => one.id === id)!,
		{ status: 'pending', error: undefined }
	);
	await main(page).getByRole('button', { name: 'Cancel backup' }).click({ timeout: 40_000 });
	await expect.poll(() => world.sent.at(-1)!.call).toBe(`POST /backups/${id}/cancel`);
	await expect(main(page).getByText('The backup is cancelled.')).toBeVisible();
});

const restoring = (now: number, more: object) => ({
	id: 'restore-1',
	app: { id: 'app-shop-web', name: 'shop-web', deleted: false },
	environment: 'production',
	status: 'running',
	volumes: ['uploads', 'sessions'],
	restored: [],
	snapshot_first: true,
	snapshot_id: 'backup-3',
	step: 'replacing',
	outcome: null,
	not_running: [],
	error_code: null,
	requested_at: new Date(now - 90_000).toISOString(),
	requested_by: { id: 'person', email: 'admin@example.com' },
	started_at: new Date(now - 80_000).toISOString(),
	finished_at: null,
	...more
});

test('a restore is followed to its end, also when it goes wrong', async ({ page }) => {
	const errors = watchErrors(page);
	await signIn(page);
	const now = Date.now();
	const world = await withWorld(page, now);
	const backup = world.backups.findLast(({ app }) => app === 'shop-web')!;
	backup.restores = [restoring(now, { status: 'pending', step: null, started_at: null })];
	await page.goto(`/backups/${backup.id}/`);
	await block(page, 'A restore waits').getByRole('button', { name: 'Cancel restore' }).click();
	await expect
		.poll(() => world.sent.at(-1)?.call)
		.toBe(`POST /backups/${backup.id}/restores/restore-1/cancel`);

	backup.restores = [restoring(now, {})];
	const steps = block(page, 'Restoring now').getByRole('list', { name: 'Steps' });
	await expect(steps.getByRole('listitem')).toHaveCount(5, { timeout: 10_000 });
	await expect(block(page, 'Restoring now')).toContainText(/1 min \d+ s/);

	const finished_at = new Date(now).toISOString();
	backup.restores = [restoring(now, { status: 'succeeded', step: null, finished_at })];
	await expect(block(page, 'Restored').getByRole('link', { name: 'Undo it' })).toHaveAttribute(
		'href',
		'/backups/backup-3/restore/',
		{ timeout: 10_000 }
	);

	const failed = { status: 'failed', error_code: 'volume_copy_failed', finished_at };
	backup.restores = [restoring(now, { ...failed, outcome: 'put_back' })];
	await page.reload();
	const problem = block(page, 'The restore failed');
	await expect(problem).toContainText('What was there was put back');
	await expect(problem).toContainText('Broken here');
	backup.restores = [restoring(now, { ...failed, outcome: 'stopped' })];
	await page.reload();
	await expect(problem).toContainText('The application stays stopped');
	await expect(problem.getByRole('link', { name: 'Restore the safety backup' })).toHaveAttribute(
		'href',
		'/backups/backup-3/restore/'
	);
	expect(errors).toEqual([]);
});

test('a restore asks first, and asks harder without a way back', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	const backup = world.backups.findLast(({ app }) => app === 'shop-web')!;
	await page.goto(`/backups/${backup.id}/restore/`);
	await expect(main(page).getByText('Back to where it came from.')).toBeVisible();
	await expect(main(page).getByText(/^198 MB, replaces the one that is there$/)).toBeVisible();
	const happens = main(page).getByRole('complementary', { name: 'What happens' });
	await expect(happens.getByRole('listitem')).toHaveCount(5);

	await main(page)
		.getByRole('checkbox', { name: /^sessions/ })
		.uncheck();
	await main(page)
		.getByRole('checkbox', { name: /^Back up what is there/ })
		.uncheck();
	await expect(happens.getByRole('listitem')).toHaveCount(4);
	await main(page).getByLabel('Into').selectOption({ label: 'wiki' });
	await main(page).locator('label', { hasText: 'Staging' }).click();
	await expect(main(page).getByText('shop-web in production is not touched.')).toBeVisible();
	await expect(
		main(page)
			.getByText(/new there$/)
			.first()
	).toBeVisible();

	await main(page).getByRole('button', { name: 'Restore 1 volume' }).click();
	const question = main(page).getByRole('group', { name: /^Replaces uploads of wiki in staging/ });
	await expect(question).toContainText('What is there now is lost.');
	const yes = question.getByRole('button', { name: 'Restore now' });
	await expect(yes).toBeDisabled();
	// What was agreed to can't change meanwhile.
	await expect(main(page).getByLabel('Into')).toBeDisabled();
	await question.getByRole('textbox').fill('wiki');
	world.refuse = () => ({ code: 'volume_shared' });
	await yes.click();
	await expect(question.getByRole('alert')).toContainText('Another application uses one of these');
	world.refuse = undefined;
	await yes.click();
	await expect(page).toHaveURL(new RegExp(`/backups/${backup.id}/$`));
	await expect(main(page).getByText('The restore has started.')).toBeVisible();
	expect(world.sent.at(-1)).toEqual({
		call: `POST /backups/${backup.id}/restore`,
		body: {
			app_id: 'app-wiki',
			environment: 'staging',
			volumes: ['uploads'],
			snapshot_first: false
		}
	});
});

test('the backup of a deleted application needs another one', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	const { id } = world.backups.find(({ app }) => app === 'old-blog')!;
	await page.goto(`/backups/${id}/restore/`);
	await expect(main(page).getByText('old-blog is deleted.')).toBeVisible();
	const submit = main(page).getByRole('button', { name: 'Restore 1 volume' });
	await expect(submit).toBeDisabled();
	await main(page).getByLabel('Into').selectOption({ label: 'orders-db' });
	await expect(submit).toBeEnabled();
	// That one is a database.
	await expect(main(page).getByText(/^The database keeps the password it had on/)).toBeVisible();
});

test('a new backup of some volumes', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	await page.goto('/backups/new/?app=app-shop-web&environment=production');
	await expect(main(page).getByLabel('What to back up')).toHaveValue('app-shop-web:production');
	await main(page)
		.getByRole('checkbox', { name: /^sessions/ })
		.uncheck();
	const stop = main(page).getByRole('checkbox', { name: 'Stop its containers while copying' });
	await expect(stop).toHaveAccessibleDescription(/They are down for about \d+ s\.$/);
	await stop.uncheck();
	await expect(stop).toHaveAccessibleDescription(/may not fit together/);
	const submit = main(page).getByRole('button', { name: 'Back up 1 volume' });
	world.refuse = () => ({ code: 'server_disk_full' });
	await submit.click();
	await expect(main(page).getByRole('alert')).toContainText('This server has no room left');
	world.refuse = undefined;
	await submit.click();
	await expect(page).toHaveURL(/\/backups\/backup-new-\d\/$/);
	expect(world.sent.at(-1)!.body).toEqual({
		environment: 'production',
		volumes: ['uploads'],
		stop_containers: false
	});

	await page.goto('/backups/new/');
	// The one that needs it most.
	await expect(main(page).getByText('Never backed up before.')).toBeVisible();
	await main(page).getByLabel('What to back up').selectOption({ label: 'orders-db, Production' });
	await main(page)
		.getByRole('checkbox', { name: /^Stop its containers/ })
		.uncheck();
	await expect(main(page).getByText(/^A database that writes during the copy/)).toBeVisible();
});

test('an upload shows how far it is, and can be stopped', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	let go: () => void = () => {};
	await page.route('**/backups/upload', async (route) => {
		await new Promise<void>((resolve) => (go = resolve));
		await route.fallback();
	});
	await page.goto('/backups/upload/');
	await main(page)
		.locator('input[type=file]')
		.setInputFiles({
			name: 'orders.tar.gz',
			mimeType: 'application/gzip',
			buffer: Buffer.alloc(200_000, 1)
		});
	await main(page).getByLabel('Belongs to').selectOption({ label: 'orders-db' });
	const send = main(page).getByRole('button', { name: 'Upload', exact: true });
	await send.click();
	await expect(main(page).getByRole('progressbar', { name: 'Upload' })).toBeVisible();
	await main(page).getByRole('button', { name: 'Stop' }).click();
	await expect(main(page).getByRole('progressbar')).toHaveCount(0);
	await expect(main(page).getByRole('alert')).toHaveCount(0);
	expect(world.sent).toEqual([]);
	go();

	await send.click();
	await expect(main(page).getByRole('progressbar')).toBeVisible();
	go();
	await expect(page).toHaveURL(/\/backups\/backup-new-\d\/$/);
	await expect(main(page).getByText('The backup is added.')).toBeVisible();
	await expect(main(page).getByText('Uploaded')).toBeVisible();
});

test('the storage is tested, changed, and its copies move', async ({ page }) => {
	const errors = watchErrors(page);
	await signIn(page);
	const world = await withWorld(page);
	await page.goto('/backups/storage/');
	const settings = block(page, 'Settings');
	await expect(settings).toContainText(/Working.*Garage, garage\.example\.com:3900/);
	await settings.getByRole('button', { name: 'Change: Where backups go' }).click();
	await expect(settings.getByLabel('Secret key', { exact: true })).toHaveAttribute(
		'placeholder',
		'Saved. Leave empty to keep it'
	);
	// The same place needs no move.
	await expect(settings.getByText(/to the new place/)).toHaveCount(0);
	await settings.getByLabel('Bucket', { exact: true }).fill('elsewhere');
	await expect(settings.getByText(/copies in company-backups move to the new place/)).toBeVisible();

	world.refuse = () => ({ code: 'storage_bucket_refused' });
	await settings.getByRole('button', { name: 'Test it' }).click();
	const steps = settings.getByRole('list', { name: 'Test' }).getByRole('listitem');
	await expect(steps.nth(2)).toContainText('Broken here');
	await expect(settings.getByRole('alert')).toContainText('This key can’t use that bucket.');
	world.refuse = undefined;
	await settings.getByRole('button', { name: 'Test it' }).click();
	await expect(settings.getByRole('status')).toContainText('It works.');

	world.refuse = (call) => {
		expect(call).toBe('PUT /backup-storage');
		world.storage = {
			...world.storage,
			id: 'storage-new',
			bucket: 'elsewhere',
			former: [
				{
					id: 'storage-now',
					mode: 'external',
					target_id: null,
					copies: 38,
					error_code: 'storage_credentials_refused'
				}
			]
		};
		return undefined;
	};
	await settings.getByRole('button', { name: 'Save' }).click();
	await expect(main(page).getByText('Saved. The copies move to the new place')).toBeVisible();
	expect(world.sent.at(-1)!.body).toMatchObject({
		mode: 'external',
		external: { bucket: 'elsewhere', secret_key: '', path_style: true }
	});
	await expect(settings).toContainText('Moving 38 copies');
	const former = block(page, 'Still in the storage used before');
	await expect(former).toContainText('38 copies left');
	await expect(former).toContainText('The storage refused the access key or its secret.');
	world.refuse = undefined;
	await former.getByRole('button', { name: 'Try now' }).click();
	await expect.poll(() => world.sent.at(-1)!.call).toBe('POST /backup-storage/move');

	await settings.getByRole('button', { name: 'Change: Keep a copy on this server' }).click();
	await settings.getByRole('checkbox').uncheck();
	await settings.getByRole('button', { name: 'Save' }).click();
	await expect
		.poll(() => world.sent.at(-1)!.body)
		.toMatchObject({ keep_local: false, external: { bucket: 'elsewhere', secret_key: '' } });
	expect(errors).toEqual([]);
});

test('an S3 storage on this server is lost with it', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	const lost = block(page, 'If something is lost');
	await page.goto('/backups/storage/');
	await expect(lost).toContainText(/copies in company-backups survive/);
	Object.assign(world.storage, { endpoint: '127.0.0.1:9000' });
	await page.reload();
	await expect(lost).toContainText('The storage runs on it too, so every backup is lost with it.');
	await expect(lost).not.toContainText('survive');
});

test('warns when copies go to the machine of the data', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	Object.assign(world.storage, { id: '', mode: 'local', bucket: '' });
	await page.goto('/backups/storage/');
	await expect(block(page, 'If something is lost')).toContainText('Every backup is lost with it.');
	const settings = block(page, 'Settings');
	await settings.getByRole('button', { name: 'Set up: Where backups go' }).click();
	await settings.getByRole('button', { name: 'Save' }).click();
	await expect(settings.getByLabel('Endpoint')).toBeFocused();
	await expect(settings.getByText('Fill this in.')).toHaveCount(3);
	// A test goes there too: the field can be out of sight from its button.
	await settings.getByRole('button', { name: 'Test it' }).click();
	await expect(settings.getByLabel('Endpoint')).toBeFocused();
	await settings.getByLabel('Access key').fill('key');
	await settings.getByLabel('Secret key', { exact: true }).fill('secret');
	await settings.getByLabel('Endpoint').fill('s3.example.com/copies');
	await settings.getByRole('button', { name: 'Test it' }).click();
	await expect(settings.getByLabel('Endpoint')).toBeFocused();
	await expect(settings.getByText(/^Only the host and its port/)).toBeInViewport();
	expect(world.sent).toEqual([]);
	await settings.getByRole('button', { name: 'Save' }).click();
	await expect(settings.getByText(/^Only the host and its port/)).toBeVisible();
	// A pasted URL says it all.
	await settings.getByLabel('Endpoint').fill('http://s3.example.com:9000/copies');
	await expect(settings.getByLabel('Endpoint')).toHaveValue('s3.example.com:9000');
	await expect(settings.getByRole('checkbox', { name: 'Use HTTPS' })).not.toBeChecked();
	await expect(settings.getByText('This storage runs on this server.')).toHaveCount(0);
	await settings.getByLabel('Endpoint').fill('localhost:9000');
	await expect(settings.getByText('This storage runs on this server.')).toBeVisible();

	await settings.getByRole('radio', { name: /^One of your targets/ }).check();
	await settings.getByLabel('Target', { exact: true }).selectOption({ label: 'Home server' });
	await expect(settings.getByText('This target is this server.')).toBeVisible();
	await settings.getByLabel('Target', { exact: true }).selectOption({ label: 'Frankfurt' });
	await expect(settings.getByText('5 applications keep data on Frankfurt too.')).toBeVisible();
	await settings.getByRole('button', { name: 'Save' }).click();
	await expect
		.poll(() => world.sent.at(-1)?.body)
		.toEqual({ mode: 'builtin', target_id: 'target-remote' });
});

test('the pages of an application have the same backups', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	const { id } = world.backups.findLast(({ app }) => app === 'shop-web')!;
	const own = '/apps/app-shop-web/backups/';
	await page.goto(`${own}${id}/`);
	await main(page).getByRole('link', { name: 'Restore', exact: true }).click();
	await expect(page).toHaveURL(new RegExp(`${own}${id}/restore/$`));
	await expect(main(page).getByLabel('Into')).toHaveValue('app-shop-web');
	await page.goto(`${own}new/`);
	await main(page).getByRole('button', { name: 'Back up 2 volumes' }).click();
	await expect(page).toHaveURL(new RegExp(`${own}backup-new-\\d/$`));
	// One of another application is not here.
	await page.goto(`${own}backup-1/`);
	await expect(main(page).getByRole('heading', { name: 'Backup not found' })).toBeVisible();
});

test('says when it tries again, then comes back', async ({ page }) => {
	await signIn(page);
	const world = await withWorld(page);
	world.broken = /^\/backup/;
	const failed: [string, string][] = [
		['/backups/', 'The backups didn’t load'],
		['/backups/all/', 'The backups didn’t load'],
		['/backups/backup-1/', 'This backup didn’t load'],
		['/backups/storage/', 'The storage settings didn’t load']
	];
	for (const [path, words] of failed) {
		await page.goto(path);
		await expect(title(page)).toHaveText(words);
		await expect(main(page).getByText(/Trying again/)).toBeVisible();
	}
	world.broken = undefined;
	await expect(block(page, 'If something is lost')).toBeVisible({ timeout: 15_000 });
});

for (const width of [1440, 768, 390, 320]) {
	for (const locale of ['en', 'fr']) {
		test(`fits ${width} pixels in ${locale}`, async ({ page }) => {
			const errors = watchErrors(page);
			await page.setViewportSize({ width, height: 900 });
			await signIn(page, { locale });
			const now = Date.now();
			const world = await withWorld(page, now);
			const last = world.backups.findLast(({ app }) => app === 'shop-web')!;
			last.restores = [restoring(now, {})];
			const failed = world.backups.findLast(({ app }) => app === 'wiki')!;
			for (const path of [
				'',
				'all/',
				'storage/',
				'new/',
				'upload/',
				`${last.id}/`,
				`${last.id}/restore/`,
				`${failed.id}/`
			]) {
				await page.goto(`/backups/${path}`);
				await expect(page.locator('html')).toHaveAttribute('lang', locale);
				await expect(title(page)).toBeVisible();
				await expect(main(page).getByRole('listitem').last()).toBeVisible();
				// Less is fine: that is the place kept for the scrollbar.
				for (const box of ['html', 'main']) {
					expect(
						await page.locator(box).evaluate((it) => it.scrollWidth - it.clientWidth),
						path
					).toBeLessThanOrEqual(0);
				}
			}
			expect(errors).toEqual([]);
		});
	}
}
