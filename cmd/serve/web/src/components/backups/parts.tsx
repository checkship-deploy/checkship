'use client';

import type { Icon } from '@phosphor-icons/react';
import {
	ArchiveIcon,
	CheckCircleIcon,
	CloudArrowUpIcon,
	GaugeIcon,
	HourglassIcon,
	PlusIcon,
	ProhibitIcon,
	UploadSimpleIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Alert, Tabs } from '@/components/layout/detail';
import { PageHeader } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { EmptyState } from '@/components/states/empty-state';
import { Busy, Trying } from '@/components/overview/parts';
import { ButtonLink } from '@/components/ui/button-link';
import { Rich } from '@/components/ui/rich';
import { api, ApiError } from '@/lib/api';
import { useAllBackups, type Backup, type Restore, type SkippedMount } from '@/lib/app-queries';
import { copiesOf, formatBytes, isCancelled, nearStorage, phaseOf } from '@/lib/backups';
import { formatDuration } from '@/lib/dates';
import { useApps, useBackupStorage, useTargets } from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import { useTexts } from '@/lib/texts';
import { useNow } from '@/lib/use-now';

/**
 * The same pages stand under Backups and under the tab of an application. Links stay where someone
 * is, and only the first kind is a page of its own.
 */
export function useHome() {
	const { id: app } = useParams<{ id?: string }>();
	return { app, home: app ? `/apps/${app}/backups/` : '/backups/', isNested: app !== undefined };
}

const good = <CheckCircleIcon size={16} aria-hidden="true" className="shrink-0 text-success" />;
const plain = <CheckCircleIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />;
const bad = <XCircleIcon size={16} aria-hidden="true" className="shrink-0 text-danger" />;
const warning = <WarningIcon size={16} aria-hidden="true" className="shrink-0 text-warning" />;
const waiting = <HourglassIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />;
const cancelled = <ProhibitIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />;
const busy = <Busy />;
export const MARKS = { good, plain, bad, warning, waiting, cancelled, busy };

const PHASES = {
	waiting,
	copying: busy,
	sending: busy,
	cancelled,
	failed: bad,
	onlyHere: warning,
	both: good,
	bothHere: plain,
	stored: good,
	local: good
};

/** The icon of a backup and its words. */
export function useBackupState() {
	const { phases } = useTexts().backups;
	const { data: storage } = useBackupStorage();
	const { data: targets } = useTargets();
	const { data: apps } = useApps();
	const near = nearStorage(storage, targets, apps);
	return (backup: Backup): [icon: ReactNode, words: string] => {
		const phase = phaseOf(backup, near);
		return [PHASES[phase], phases[phase]];
	};
}

export function useRestoreState() {
	const { restoreStates } = useTexts().backups;
	return (restore: Restore): [icon: ReactNode, words: string] => {
		if (isCancelled(restore)) return [cancelled, restoreStates.cancelled];
		const icon = { pending: waiting, running: busy, succeeded: good, failed: bad }[restore.status];
		return [icon, restoreStates[restore.status]];
	};
}

/** A state is always an icon and words. */
export const State = ({ of: [icon, words] }: { of: [icon: ReactNode, words: ReactNode] }) => (
	<span className="inline-flex items-center gap-2">
		{icon}
		<span>{words}</span>
	</span>
);

/** What a code of the server means, and what to do about it. */
export function useBackupError() {
	const { errors, otherError } = useTexts().backups;
	return (code: string) => errors[code] ?? otherError;
}

/** The same for questions and forms, in one sentence after the other. */
export function useRefusals() {
	const { errors } = useTexts().backups;
	return Object.fromEntries(
		Object.entries(errors).map(([code, [what, todo]]) => [code, `${what}. ${todo}`])
	);
}

/** Short enough for a title: 4 Dec, 14:32. */
export function useShortDate() {
	const { locale } = useTexts();
	const format = new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit'
	});
	return (value: string) => format.format(new Date(value));
}

export function useSize() {
	const { locale } = useTexts();
	return (bytes: number) => formatBytes(bytes, locale);
}

/** What someone does with a backup, wherever its button is. One at a time. */
export function useBackupActions() {
	const { backups: text, actions } = useTexts();
	const refusals = useRefusals();
	const client = useQueryClient();
	const note = useNote();
	const [running, setRunning] = useState<string>();
	const [problem, setProblem] = useState<{ id: string; text: string }>();

	const refresh = () =>
		Promise.all(
			['backups', 'apps', 'jobs'].map((topic) => client.invalidateQueries({ queryKey: [topic] }))
		);
	const run = async (action: 'retry' | 'store' | 'cancel', ...ids: string[]) => {
		if (running) return;
		const [id] = ids;
		setRunning(`${action}:${id}`);
		setProblem(undefined);
		try {
			for (const one of ids) await api('POST', `/backups/${one}/${action}`);
			if (action !== 'retry') note(action === 'store' ? text.sent : text.cancelled);
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			const words = error.code === 'offline' ? actions.offline : actions.failed;
			setProblem({ id, text: refusals[error.code] ?? words });
		}
		await refresh();
		setRunning(undefined);
	};
	const remove = async (id: string) => {
		await api('DELETE', `/backups/${id}`);
		client.removeQueries({ queryKey: ['backups', id] });
		await refresh();
	};
	return { run, remove, refresh, running, problem };
}

/** The browser asks where to put it, or puts it with the others. */
export function download({ id }: Backup) {
	const link = document.createElement('a');
	link.href = `/api/v1/backups/${id}/download`;
	link.download = '';
	link.click();
}

export const Clock = ({ since }: { since: string }) =>
	formatDuration((useNow(true) - Date.parse(since)) / 1000);

type BackupsHeaderProps = { tab: 'overview' | 'all' | 'storage' };

/** The head of the three pages about all backups. */
export function BackupsHeader({ tab }: BackupsHeaderProps) {
	const { backups: text } = useTexts();
	const size = useSize();
	const { data: backups } = useAllBackups();
	const { data: storage } = useBackupStorage();
	const { good: count = 0 } = backups ? copiesOf(backups) : {};
	const room = (backups ?? []).reduce(
		(sum, { status, result }) => sum + (status === 'succeeded' ? (result?.size ?? 0) : 0),
		0
	);
	const isDown = storage && (storage.status === 'failed' || storage.problem);
	const tabs: [string, string, Icon, number?, ReactNode?][] = [
		['overview', '/backups/', GaugeIcon],
		['all', '/backups/all/', ArchiveIcon, backups?.length],
		[
			'storage',
			'/backups/storage/',
			CloudArrowUpIcon,
			undefined,
			isDown ? (
				<>
					{bad}
					<span className="sr-only">{text.storageDown}</span>
				</>
			) : (
				storage?.mode === 'local' && (
					<>
						{warning}
						<span className="sr-only">{text.storageMissing}</span>
					</>
				)
			)
		]
	];
	return (
		<>
			<PageHeader
				title={text.title}
				description={
					backups ? (
						`${text.count(count)}, ${size(room)}`
					) : (
						<i aria-hidden="true" className="mt-3 block h-2.5 w-56 rounded-md bg-selected" />
					)
				}
				action={
					<div className="flex flex-wrap gap-3">
						<ButtonLink
							href="/backups/upload/"
							icon={<UploadSimpleIcon size={16} aria-hidden="true" />}
						>
							{text.upload}
						</ButtonLink>
						<ButtonLink
							href="/backups/new/"
							// The storage page has a more important one.
							variant={tab === 'storage' ? 'secondary' : 'primary'}
							icon={<PlusIcon size={16} aria-hidden="true" />}
						>
							{text.create}
						</ButtonLink>
					</div>
				}
			/>
			<Tabs
				label={text.title}
				tabs={tabs.map(([name, href, icon, count, mark]) => ({
					href,
					icon,
					label: text.tabs[name as BackupsHeaderProps['tab']],
					count,
					mark,
					isCurrent: name === tab
				}))}
			/>
		</>
	);
}

type LoadFailedProps = { title: string; query: Parameters<typeof Trying>[0]['query'] };

/** Nothing can be shown. It tries again by itself, and says when. */
export function BackupsFailed({ title, query }: LoadFailedProps) {
	const text = useTexts().backups;
	return (
		<EmptyState
			scene="failed"
			isNested={useHome().isNested}
			title={title}
			description={
				<>
					<span role="alert">{text.failedReason}</span>
					<br />
					<Trying query={query} />
				</>
			}
		/>
	);
}

type WarnProps = { icon?: ReactNode; children: string; action?: ReactNode };

/** One line under the title that someone should know, with what to do about it. */
export const Warn = ({ icon = warning, children, action }: WarnProps) => (
	<Alert>
		<p className="flex max-w-[75ch] flex-1 basis-80 gap-3">
			<span className="mt-0.5">{icon}</span>
			<span>
				<Rich>{children}</Rich>
			</span>
		</p>
		{action}
	</Alert>
);

/** Something to know, next to the field it is about. */
export const Hint = ({ icon = warning, children }: { icon?: ReactNode; children: ReactNode }) => (
	<span className="flex gap-2.5">
		<span className="mt-0.5 shrink-0">{icon}</span>
		<span>{typeof children === 'string' ? <Rich>{children}</Rich> : children}</span>
	</span>
);

/** Whether an application is one of the databases of the templates. */
export function useIsDatabase() {
	const { data: apps } = useApps();
	return (id: string) => {
		const app = apps?.find((one) => one.id === id);
		return app !== undefined && templateOfApp(app)?.category === 'database';
	};
}

type DownProps = { items: [icon: Icon, title: ReactNode, note?: ReactNode][] };

/** What happens, from the top down. One line runs through the middle of every icon. */
export const Down = ({ items }: DownProps) => (
	<ol>
		{items.map(([ItemIcon, title, note], index) => (
			<li
				key={index}
				className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3.5 pb-5 last:pb-0 not-last:before:absolute not-last:before:top-8 not-last:before:bottom-0 not-last:before:left-4 not-last:before:border-l not-last:before:border-line"
			>
				<span className="grid size-8 place-items-center">
					<ItemIcon size={20} aria-hidden="true" />
				</span>
				<div className="min-w-0 pt-1.5 [overflow-wrap:anywhere]">
					<p className="font-medium">{title}</p>
					{note && <p className="text-sm text-muted">{note}</p>}
				</div>
			</li>
		))}
	</ol>
);

/** What backups don't hold, and what to do to have it in them. */
export function LeftOut({ mounts }: { mounts: SkippedMount[] }) {
	const text = useTexts().backups;
	return mounts.map(({ service, kind, source, target }) => (
		<p key={service + target} className="mt-4 flex max-w-[75ch] gap-2.5">
			<span className="mt-0.5">{warning}</span>
			<span className="[overflow-wrap:anywhere]">
				<Rich>{text.notIn(source || target, service)}</Rich> {text.skipped[kind]}
			</span>
		</p>
	));
}
