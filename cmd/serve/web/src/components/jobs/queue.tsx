'use client';

import { createContext, useContext } from 'react';
import type { Icon } from '@phosphor-icons/react';
import {
	ArchiveIcon,
	CloudIcon,
	HardDrivesIcon,
	HourglassIcon,
	ListChecksIcon,
	RocketLaunchIcon,
	TrashIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { jobState, jobSubject, type JobKind, type JobState } from '@/lib/jobs';
import { useApps, useTargets, type Job, type Target } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

type Queue = {
	/** What was loaded, oldest first. */
	jobs: Job[];
	/** How many there are on the server. */
	total: number;
	isPaused: boolean;
	/** The time, every second. Stands still during a pause. */
	now: number;
};

export const QueueContext = createContext<Queue>({ jobs: [], total: 0, isPaused: false, now: 0 });
export const useQueue = () => useContext(QueueContext);

export const JOB_ICONS: Record<JobKind, Icon> = {
	deploy: RocketLaunchIcon,
	configure_target: HardDrivesIcon,
	cleanup_app: TrashIcon,
	delete_app: TrashIcon,
	cleanup_target: TrashIcon,
	delete_target: TrashIcon,
	backup_volumes: ArchiveIcon,
	restore_volumes: ArchiveIcon,
	store_backup: ArchiveIcon,
	move_backups: ArchiveIcon,
	configure_storage: ArchiveIcon,
	sync_cloudflare: CloudIcon,
	disconnect_cloudflare: CloudIcon,
	other: ListChecksIcon
};

export type NamedJob = {
	job: Job;
	state: JobState;
	kind: JobKind;
	/** What it acts on: an application, a target, or else what it does. */
	name: string;
	/** What it does, and for which environment. */
	about: string;
	/** The page of its application or deployment. */
	appPage?: string;
	isDeployment: boolean;
	target?: Target;
};

/** Puts the names of applications and targets on jobs, which only have their IDs. */
export function useNamed(): (job: Job) => NamedJob {
	const { jobs: text, common } = useTexts();
	const { data: apps = [] } = useApps();
	const { data: targets = [] } = useTargets();

	return (job) => {
		const { kind, app: appId, number, environment, target: targetId } = jobSubject(job, apps);
		const app = apps.find(({ id }) => id === appId);
		const target = targets.find(({ id }) => id === targetId);
		const kindName = text.kinds[kind];
		const isDeployment = kind === 'deploy' && number !== undefined;
		const hasSubject = app || target;
		return {
			job,
			state: jobState(job),
			kind,
			name: app ? (isDeployment ? `${app.name} #${number}` : app.name) : (target?.name ?? kindName),
			about: [
				hasSubject ? kindName : job.resource_id,
				environment && common.environments[environment]
			]
				.filter(Boolean)
				.join(', '),
			appPage:
				app && (isDeployment ? `/apps/${app.id}/deployments/${number}/` : `/apps/${app.id}/`),
			isDeployment,
			target
		};
	};
}

export function JobStateIcon({ state }: { state: JobState }) {
	if (state === 'running') return <DotMatrixLoader />;
	return state === 'failed' ? (
		<WarningIcon size={16} aria-hidden="true" className="shrink-0 text-warning" />
	) : (
		<HourglassIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />
	);
}
