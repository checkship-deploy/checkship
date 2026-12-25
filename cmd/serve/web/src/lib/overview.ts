import { deploymentOutcome, type App, type Deployment, type Environment } from './queries';

/** What the server can sum up: the days before today, and today. */
export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

export const isGoing = ({ state }: Deployment) =>
	['running', 'waiting'].includes(deploymentOutcome(state));

const byNewest = (a: Deployment, b: Deployment) => b.requested_at.localeCompare(a.requested_at);

/**
 * What is known of an application. Its latest ones are not enough: while one runs, a newer one can
 * already wait behind it.
 */
export function knownOf(app: App, last: Deployment[] = []): Deployment[] {
	const latest = Object.values(app.latest_deployments).filter((one) => one != null);
	const numbers = new Set(latest.map((one) => one.deployment_number));
	return [...latest, ...last.filter((one) => !numbers.has(one.deployment_number))];
}

/** The applications that moved last: first what is on its way, then the newest. */
export function movedLast(apps: App[], most = 4): App[] {
	const newest = (app: App) => {
		const latest = knownOf(app);
		return latest.find(isGoing) ?? latest.toSorted(byNewest)[0];
	};
	return apps
		.flatMap((app) => {
			const one = newest(app);
			return one ? [{ app, one }] : [];
		})
		.toSorted((a, b) => Number(isGoing(b.one)) - Number(isGoing(a.one)) || byNewest(a.one, b.one))
		.slice(0, most)
		.map(({ app }) => app);
}

/** What runs and what waits, the oldest first, and the last one that ended. */
export function liveOf(known: Deployment[]) {
	const start = ({ state, requested_at }: Deployment) => state.started_at ?? requested_at;
	const inState = (outcome: string) =>
		known
			.filter(({ state }) => deploymentOutcome(state) === outcome)
			.toSorted((a, b) => start(a).localeCompare(start(b)));
	const ended = known
		.filter(({ state }) => state.finished_at)
		.toSorted((a, b) => b.state.finished_at!.localeCompare(a.state.finished_at!))
		.at(0);
	return { running: inState('running'), waiting: inState('waiting'), ended };
}

/**
 * What came after a failure, from the last deployments of its environment. The first one that
 * worked repaired it. When the list doesn't go back that far, that one is not known.
 */
export function repairOf({ deployment_number: number }: Deployment, last: Deployment[]) {
	const later = last.filter((one) => one.deployment_number > number);
	const worked = later.findLast(({ state }) => deploymentOutcome(state) === 'succeeded');
	const isComplete = later.length < last.length;
	return { worked, isFirst: isComplete, next: worked ? undefined : later.findLast(isGoing) };
}

/** The newest deployment of all, or of one environment. */
export const newestOf = (apps: App[], environment: Environment | '' = '') =>
	apps
		.flatMap(({ latest_deployments: latest }) =>
			environment ? [latest[environment]] : [latest.production, latest.staging]
		)
		.filter((one) => one != null)
		.toSorted(byNewest)[0] as Deployment | undefined;

export function median(values: number[]): number | undefined {
	const sorted = values.toSorted((a, b) => a - b);
	const half = sorted.length >> 1;
	return sorted.length % 2
		? sorted[half]
		: sorted.length
			? (sorted[half - 1] + sorted[half]) / 2
			: undefined;
}

/** Seconds that one like this takes: half of the ones that worked there were faster. */
export function usualTime(deployments: Deployment[], environment: Environment) {
	const worked = deployments.filter(
		({ state }) => deploymentOutcome(state) === 'succeeded' && state.started_at && state.finished_at
	);
	const seconds = (some: Deployment[]) =>
		some.map(
			({ state }) =>
				(Date.parse(state.finished_at ?? '') - Date.parse(state.started_at ?? '')) / 1000
		);
	return (
		median(seconds(worked.filter((one) => one.environment === environment))) ??
		median(seconds(worked))
	);
}

/** The last one that came to an end. One that was cancelled says nothing about what runs. */
export const lastFinished = (deployments: Deployment[], environment: Environment) =>
	deployments.find(
		(one) =>
			one.environment === environment &&
			['succeeded', 'failed'].includes(deploymentOutcome(one.state))
	);
