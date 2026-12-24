import { ENVIRONMENTS, type App, type Environment, type Target } from './queries';
import { targetState } from './targets';

export type NameProblem = 'noName' | 'badName' | 'staging';

/** The rules of the server (internal/deployment/domain/appname.go). */
export function nameProblem(name: string): NameProblem | undefined {
	if (!name) return 'noName';
	if (!/^[a-z0-9_-]+$/.test(name)) return 'badName';
	return name.endsWith('-staging') ? 'staging' : undefined;
}

/** The names in use on a target. */
export const namesOn = (apps: App[], target: string): string[] =>
	apps
		.filter((app) => ENVIRONMENTS.some((name) => app[`${name}_target`].id === target))
		.map(({ name }) => name);

/** The environment where another application already has this name, on the target of this one. */
export const takenIn = (
	apps: App[],
	name: string,
	targets: Record<Environment, string>
): Environment | undefined =>
	ENVIRONMENTS.find((environment) =>
		apps.some(
			(app) => app.name === name && app[`${environment}_target`].id === targets[environment]
		)
	);

export type RepositoryProblem = 'noRepository' | 'badRepository';

/** The server takes every address with a scheme. */
export function repositoryProblem(address: string): RepositoryProblem | undefined {
	const typed = address.trim();
	if (!typed) return 'noRepository';
	return /^[a-z][a-z0-9+.-]*:\/\/[^\s/]+\/?\S*$/i.test(typed) ? undefined : 'badRepository';
}

/** Where an application can go. */
export const usableTargets = (targets: Target[]) =>
	targets.filter((target) => targetState(target) !== 'deleting');

/** The target that is chosen for you: the first one that is ready. */
export const firstTarget = (targets: Target[]): string =>
	(targets.find((target) => targetState(target) === 'ready') ?? targets[0])?.id ?? '';
