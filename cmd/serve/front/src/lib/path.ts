/**
 * Expose application routes.
 */
const routes = {
	/**
	 * In ../web, so it needs a full page load. `ended` says that this device was signed out while it
	 * was in use.
	 */
	signin: (redirectTo: string, ended = false) =>
		`/signin/?redirectTo=${encodeURIComponent(redirectTo)}${ended ? '&ended=1' : ''}`,
	/** The same. */
	settings: '/settings/',
	apiKey: '/settings/#api-key',
	dashboard: '/',
	/** Applications, targets, jobs and registries are there too. */
	apps: '/apps/',
	createApp: '/apps/new/',
	templates: '/apps/templates/',
	app: (id: string) => `/apps/${id}/`,
	appLogs: (id: string, environment: 'production' | 'staging' = 'production') =>
		`/apps/${id}/logs/?environment=${environment}`,
	appBackups: (id: string) => `/apps/${id}/backups/`,
	createDeployment: (id: string) => `/apps/${id}/deployments/new/`,
	deployment: (id: string, number: number) => `/apps/${id}/deployments/${number}/`,
	targets: '/targets/',
	createTarget: '/targets/new/',
	jobs: '/jobs/',
	backups: '/backups',
	backupStorage: '/backups/storage',
	registries: '/registries/',
	createRegistry: '/registries/new/'
} as const;

export default routes;
