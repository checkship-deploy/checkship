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
	apps: '/apps',
	createApp: '/apps/new',
	templates: '/apps/templates',
	editApp: (id: string) => `/apps/${id}/edit`,
	app: (id: string) => `/apps/${id}`,
	appDeployments: (id: string) => `/apps/${id}/deployments`,
	appLogs: (id: string, environment?: 'production' | 'staging') =>
		environment && environment !== 'production'
			? `/apps/${id}/logs?environment=${environment}`
			: `/apps/${id}/logs`,
	appBackups: (id: string) => `/apps/${id}/backups`,
	appCompose: (id: string) => `/apps/${id}/compose`,
	createDeployment: (id: string) => `/apps/${id}/deployments/new`,
	deployment: (id: string, number: number) => `/apps/${id}/deployments/${number}`,
	/** Targets, jobs and registries are there too. */
	targets: '/targets/',
	createTarget: '/targets/new/',
	target: (id: string) => `/targets/${id}/`,
	editTarget: (id: string) => `/targets/${id}/settings/`,
	jobs: '/jobs/',
	backups: '/backups',
	backupStorage: '/backups/storage',
	registries: '/registries/',
	createRegistry: '/registries/new/'
} as const;

export default routes;
