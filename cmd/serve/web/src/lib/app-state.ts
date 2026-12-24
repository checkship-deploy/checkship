import type { DeploymentDetail, Service } from './app-queries';
import { ENVIRONMENTS, deploymentOutcome, type Deployment, type Environment } from './queries';

/** Every http address of the main service: its own domains first, then the default one. */
export function liveUrls(deployment?: DeploymentDetail): string[] {
	for (const service of deployment?.state.services ?? []) {
		if (service.urls?.length) return service.urls;
		// Only a web address can be visited: the tcp:// one of a database opens nothing in a browser.
		const url = service.entrypoints.find((entry) => entry.url && entry.router === 'http')?.url;
		if (url) return [url];
	}
	return [];
}

export type SocketAddress = {
	service: string;
	/** Known once the target chose the port. */
	outside?: string;
	inside: string;
};

/** Added to the name of an application in staging. */
export const suffixOf = (environment: Environment) => (environment === 'staging' ? '-staging' : '');

/**
 * Where a database or a broker is reached. The other applications of the target use
 * `<service>.<application>`, on the port of the container itself.
 */
export const socketAddresses = (
	deployment: DeploymentDetail | undefined,
	app: string,
	environment: Environment
): SocketAddress[] =>
	(deployment?.state.services ?? []).flatMap(({ name, entrypoints }) =>
		entrypoints
			.filter(({ router }) => router === 'tcp' || router === 'udp')
			.map(({ url, port }) => ({
				service: name,
				outside: url ?? undefined,
				inside: `${name}.${app}${suffixOf(environment)}:${port}`
			}))
	);

/** The names of the services with a web page, which can have domains. */
export const webServices = (deployment?: DeploymentDetail): string[] =>
	(deployment?.state.services ?? [])
		.filter(({ entrypoints }) =>
			entrypoints.some(({ router, is_custom }) => router === 'http' && !is_custom)
		)
		.map(({ name }) => name);

export type EnvironmentState<T extends Deployment> = {
	/** The last one, whatever came of it. */
	last?: T;
	/** The one visitors get. */
	live?: T;
};

/** What an environment runs, out of its deployments, newest first. */
export function stateOf<T extends Deployment>(
	deployments: T[],
	environment: Environment
): EnvironmentState<T> {
	const own = deployments.filter((one) => one.environment === environment);
	return {
		last: own[0],
		live: own.find(({ state }) => deploymentOutcome(state) === 'succeeded')
	};
}

/** What staging runs that production doesn't have yet. */
export function promotable<T extends Deployment>(deployments: T[]): T | undefined {
	const [production, staging] = ENVIRONMENTS.map((name) => stateOf(deployments, name).live);
	const isNewer = staging && staging.deployment_number > (production?.deployment_number ?? 0);
	return isNewer ? staging : undefined;
}

/** An address without its scheme or its last slash. */
export const bareUrl = (url: string) => url.replace(/^\w+:\/\//, '').replace(/\/$/, '');

/** The address that Visit opens, and whether the person chose it. */
export function mainAddress(deployment?: DeploymentDetail) {
	const [url] = liveUrls(deployment);
	if (!url) return undefined;
	const services = deployment?.state.services ?? [];
	return { url, isOwn: services.some(({ domains }) => domains?.includes(bareUrl(url))) };
}

/** Every address of one service, its own domains first. The last of `urls` is the default one. */
export function addressesOf({ urls = [], domains = [], entrypoints }: Service) {
	const others = entrypoints.flatMap(({ url, router }) => (url && router === 'http' ? url : []));
	const standard = domains.length > 0 ? urls.at(-1) : undefined;
	return [...new Set([...urls, ...others])].map((url) => ({ url, isDefault: url === standard }));
}
