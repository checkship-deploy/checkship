import type { App, Environment, Job } from './queries';

/** What a job does. The names are the end of the API's: deployment.command.deploy. */
export const JOB_KINDS = [
	'deploy',
	'configure_target',
	'cleanup_app',
	'delete_app',
	'cleanup_target',
	'delete_target',
	'backup_volumes',
	'restore_volumes',
	'store_backup',
	'move_backups',
	'configure_storage',
	'sync_cloudflare',
	'disconnect_cloudflare'
] as const;
export type JobKind = (typeof JOB_KINDS)[number] | 'other';

export const JOB_RULES = {
	keepsOrder: 1,
	waits: 2,
	cancellable: 4,
	replaced: 8,
	notOnceStarted: 16
} as const;
export type JobRule = keyof typeof JOB_RULES;

export const hasRule = ({ policy }: Pick<Job, 'policy'>, rule: JobRule) =>
	(policy & JOB_RULES[rule]) !== 0;

/** Someone can still take it out of the queue. Some can't be stopped half way, once they began. */
export const canCancel = (job: Job) =>
	hasRule(job, 'cancellable') &&
	!job.retrieved &&
	!(hasRule(job, 'notOnceStarted') && Boolean(job.error_code));

export type JobSubject = {
	kind: JobKind;
	app?: string;
	number?: number;
	environment?: Environment;
	target?: string;
};

/** Deployments, backups and restores of one environment share a group, named after its project. */
const PROJECT = /^deployment\.deployment\.deploy\..+-(production|staging)-(\w+)$/;

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);

/** What a job acts on, read from what the server keeps about it. */
export function jobSubject(job: Job, apps: App[]): JobSubject {
	const name = job.message_name.replace('deployment.command.', '');
	const kind = JOB_KINDS.find((known) => known === name) ?? 'other';
	const data = parse(job.message_data);
	const [, groupEnvironment, groupApp] = PROJECT.exec(job.group) ?? [];

	// The project has the ID of its application in small letters.
	const app =
		text(data.app_id) ??
		(kind === 'delete_app' ? text(data.id) : undefined) ??
		(groupApp && apps.find(({ id }) => id.toLowerCase() === groupApp)?.id);
	const environment = [data.environment, groupEnvironment].find(
		(value): value is Environment => value === 'production' || value === 'staging'
	);
	const home = environment && apps.find(({ id }) => id === app)?.[`${environment}_target`]?.id;
	return {
		kind,
		app: app || undefined,
		number: typeof data.deployment_number === 'number' ? data.deployment_number : undefined,
		environment,
		target: text(data.target_id) ?? (kind.endsWith('_target') ? text(data.id) : home)
	};
}

function parse(data: string): Record<string, unknown> {
	try {
		const value: unknown = JSON.parse(data);
		return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
	} catch {
		return {};
	}
}

export type JobState = 'running' | 'failed' | 'waiting';

export function jobState(job: Job): JobState {
	if (job.retrieved) return 'running';
	return job.error_code ? 'failed' : 'waiting';
}

/** The job that has to finish before this one, if it is in the list. */
export function jobAhead(job: Job, jobs: Job[]): Job | undefined {
	if (jobState(job) !== 'waiting') return undefined;
	const others = jobs.filter(({ id }) => id !== job.id);
	return (
		others.find((other) => other.retrieved && other.group === job.group) ??
		(hasRule(job, 'waits')
			? others.find(
					(other) => other.resource_id === job.resource_id && other.queued_at <= job.queued_at
				)
			: undefined)
	);
}

/** Between two moments, never below zero: the clock of the server can be a little ahead. */
export const secondsBetween = (from: string | number, to: string | number) =>
	Math.max(0, Math.ceil((new Date(to).getTime() - new Date(from).getTime()) / 1000));

const SECRET = /key|secret|password|token/i;

/** The data of a job, one value on each line. Moving the backups needs the keys of their storage. */
export function prettyData(data: string): string {
	try {
		return JSON.stringify(
			JSON.parse(data),
			(name, value: unknown) => (typeof value === 'string' && SECRET.test(name) ? '***' : value),
			2
		);
	} catch {
		return data;
	}
}
