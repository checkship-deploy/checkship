'use client';

import {
	ArchiveIcon,
	ArrowsClockwiseIcon,
	ClockCounterClockwiseIcon,
	CloudArrowUpIcon,
	DownloadSimpleIcon,
	ProhibitIcon,
	TrashIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useNote } from '@/components/layout/panes';
import { DaySections, JOINED, JOINED_ICON } from '@/components/overview/feed';
import { Stale } from '@/components/overview/overview';
import { Calm, Ghosts, Strip } from '@/components/overview/parts';
import { Button } from '@/components/ui/button';
import { TwoLines } from '@/components/ui/data-table';
import { RowMenu } from '@/components/ui/menu';
import { Notice } from '@/components/ui/notice';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select-field';
import { isBackupBusy, useAllBackups, type Backup } from '@/lib/app-queries';
import {
	BACKUP_STATES,
	fitsFilters,
	isCancelled,
	isGood,
	volumesIn,
	type BackupFilters
} from '@/lib/backups';
import { cn } from '@/lib/cn';
import { ENVIRONMENTS, useBackupStorage } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import {
	BackupsFailed,
	BackupsHeader,
	Clock,
	download,
	useBackupActions,
	useBackupError,
	useBackupState,
	useRefusals,
	useShortDate,
	useSize
} from './parts';
import { AppName } from './period';

const STEP = 30;
const NONE: BackupFilters = { q: '', app: '', environment: '', state: '' };
const NAMES = Object.keys(NONE) as (keyof BackupFilters)[];

const readFilters = (query: URLSearchParams) =>
	Object.fromEntries(NAMES.map((name) => [name, query.get(name) ?? ''])) as BackupFilters;

/** They are in the address, so Back and a reload keep them, and other pages can link to them. */
function useFilters() {
	const filters = readFilters(useSearchParams());
	const change = (some: Partial<BackupFilters>) => {
		// Not what is drawn: a change just before this one can still be on its way there.
		const { pathname, search } = window.location;
		const next = { ...readFilters(new URLSearchParams(search)), ...some };
		const query = new URLSearchParams(Object.entries(next).filter(([, value]) => value));
		window.history.replaceState(null, '', query.size > 0 ? `${pathname}?${query}` : pathname);
	};
	return { filters, change };
}

/** Every backup by day, also those of applications that are gone. */
export function AllBackups() {
	const { backups: words, common } = useTexts();
	const text = words.list;
	const query = useAllBackups();
	const { data: backups } = query;
	const { filters, change } = useFilters();
	const [most, setMost] = useState(STEP);
	const actions = useBackupActions();
	const [asked, setAsked] = useState<string>();
	// What comes in while someone looks is marked for a moment.
	const [openedAt] = useState(() => Date.now());

	if (!backups && query.errorUpdateCount > 0) {
		return <BackupsFailed title={words.failed} query={query} />;
	}
	const apps = [...new Map((backups ?? []).map(({ app }) => [app.id, app])).values()].toSorted(
		(a, b) => a.name.localeCompare(b.name)
	);
	const found = (backups ?? []).filter((one) => fitsFilters(one, filters));
	const setFilter = (some: Partial<BackupFilters>) => {
		setMost(STEP);
		change(some);
	};
	const picks: [keyof BackupFilters, string, string, (readonly [string, string])[]][] = [
		[
			'app',
			text.app,
			text.allApps,
			apps.map(({ id, name, deleted }) => [id, deleted ? `${name} ${words.deleted}` : name])
		],
		[
			'environment',
			common.environment,
			text.allEnvironments,
			ENVIRONMENTS.map((name) => [name, common.environments[name]])
		],
		['state', text.state, text.allStates, BACKUP_STATES.map((name) => [name, text.states[name]])]
	];

	return (
		<>
			<BackupsHeader tab="all" />
			{backups && query.isError && <Stale query={query} />}
			<Strip className="flex flex-wrap items-center gap-x-4 gap-y-3 px-(--gutter) py-4">
				<SearchField
					label={text.search}
					placeholder={text.searchHint}
					value={filters.q}
					onChange={(q) => setFilter({ q })}
					className="flex-[1_1_13rem] max-md:basis-full"
				/>
				{picks.map(([name, label, all, options]) => (
					<Select
						key={name}
						id={`backups-${name}`}
						label={label}
						options={[['', all], ...options]}
						value={filters[name]}
						onChange={(value) => setFilter({ [name]: value })}
						className="w-46 max-md:flex-[1_1_9rem]"
					/>
				))}
			</Strip>
			<Strip className="px-(--gutter) py-(--header-space)">
				{!backups ? (
					<>
						<p role="status" className="sr-only">
							{words.loading}
						</p>
						<Ghosts count={6} className="h-11" />
					</>
				) : found.length === 0 ? (
					<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
						<Calm
							title={backups.length > 0 ? text.none : text.empty}
							note={backups.length > 0 ? text.hidden(backups.length) : text.emptyNote}
						/>
						{backups.length > 0 && (
							<Button size="compact" onClick={() => setFilter(NONE)}>
								{text.clear}
							</Button>
						)}
					</div>
				) : (
					<>
						<DaySections items={found.slice(0, most)} at={({ requested_at }) => requested_at}>
							{(backup) => (
								<BackupRow
									key={backup.id}
									backup={backup}
									isNew={Date.parse(backup.requested_at) > openedAt}
									isAsked={asked === backup.id}
									onAsk={(isAsked) => setAsked(isAsked ? backup.id : undefined)}
									isLastGood={isLastGood(backup, backups)}
									actions={actions}
								/>
							)}
						</DaySections>
						<div className="mt-3 flex min-h-9 flex-wrap items-center justify-between gap-3">
							<p role="status" className="text-sm text-muted tabular-nums">
								{found.length > most
									? text.shown(most, found.length)
									: found.length < backups.length
										? text.shown(found.length, backups.length)
										: text.end}
							</p>
							{found.length > most && (
								<Button size="compact" onClick={() => setMost(most + STEP)}>
									{text.more}
								</Button>
							)}
						</div>
					</>
				)}
			</Strip>
		</>
	);
}

/** Without it there is nothing to go back to. */
export const isLastGood = (backup: Backup, all: Backup[]) =>
	isGood(backup) &&
	!all.some(
		(one) =>
			one !== backup &&
			one.id !== backup.id &&
			isGood(one) &&
			one.app.id === backup.app.id &&
			one.environment === backup.environment
	);

type BackupRowProps = {
	backup: Backup;
	isNew: boolean;
	isAsked: boolean;
	isLastGood: boolean;
	onAsk: (isAsked: boolean) => void;
	actions: ReturnType<typeof useBackupActions>;
};

function BackupRow({ backup, isNew, isAsked, isLastGood, onAsk, actions }: BackupRowProps) {
	const { backups: text, common, locale } = useTexts();
	const { data: storage } = useBackupStorage();
	const size = useSize();
	const date = useShortDate();
	const errorOf = useBackupError();
	const [icon, words] = useBackupState()(backup);
	const note = useNote();
	const { id, app, environment, status, trigger, result, requested_at, started_at } = backup;
	const page = `/backups/${id}/`;
	const isBad = status === 'failed' && !isCancelled(backup);
	const problem = actions.problem?.id === id ? actions.problem.text : undefined;
	const names = volumesIn(backup).join(', ') || text.now.allVolumes;

	if (isAsked) {
		return (
			<li className="-mx-4 rounded-md bg-subtle px-4 py-4 [&_button]:bg-selected">
				<DeleteQuestion
					backup={backup}
					isLastGood={isLastGood}
					onDelete={async () => {
						await actions.remove(id);
						note(text.remove.done);
					}}
					onClose={() => onAsk(false)}
				/>
			</li>
		);
	}
	return (
		<li
			className={cn(
				'relative grid grid-cols-[2rem_minmax(0,1fr)_auto_2.75rem] items-start gap-x-3 gap-y-0.5 rounded-md py-2.5',
				'@min-[40rem]:min-h-14 @min-[40rem]:grid-cols-[2rem_minmax(0,1fr)_6rem_12rem_4.75rem_2.75rem] @min-[40rem]:items-center @min-[40rem]:gap-x-4 @min-[40rem]:py-1',
				'@min-[58rem]:grid-cols-[2rem_minmax(0,1fr)_6rem_12rem_4.75rem_4.75rem_2.75rem]',
				JOINED,
				isNew && 'just-came'
			)}
		>
			<span className={JOINED_ICON}>{icon}</span>
			<TwoLines
				canWrap={isBad}
				note={
					isBad
						? errorOf(backup.error_code ?? '')[0]
						: [trigger !== 'manual' && text.triggers[trigger], names].filter(Boolean).join(', ')
				}
			>
				<Link href={page} className="font-medium underline-offset-4 hover:underline">
					<AppName app={app} />
				</Link>
			</TwoLines>
			<span className="@max-[40rem]:col-span-3 @max-[40rem]:col-start-2 @max-[40rem]:row-start-2 @max-[40rem]:justify-self-end @max-[40rem]:text-sm @max-[40rem]:text-muted">
				{common.environments[environment]}
			</span>
			<span className="min-w-0 tabular-nums @max-[40rem]:col-span-3 @max-[40rem]:col-start-2 @max-[40rem]:row-start-2 @max-[40rem]:pr-20 @max-[40rem]:text-sm">
				{words}
				{status === 'running' && started_at && (
					<>
						, <Clock since={started_at} />
					</>
				)}
			</span>
			<span className="text-right text-muted tabular-nums @max-[58rem]:hidden">
				{result && size(result.size)}
			</span>
			<time
				dateTime={requested_at}
				className="text-right whitespace-nowrap text-muted tabular-nums @max-[40rem]:col-start-3 @max-[40rem]:row-start-1"
			>
				{new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(requested_at))}
			</time>
			<span className="justify-self-end @max-[40rem]:col-start-4 @max-[40rem]:row-start-1 @max-[40rem]:-mt-1.5">
				<RowMenu
					of={`${app.name}, ${date(requested_at)}`}
					groups={[
						[
							{ icon: ArchiveIcon, label: text.list.open, href: page },
							isGood(backup) && {
								icon: ClockCounterClockwiseIcon,
								label: text.restore,
								href: `${page}restore/`
							},
							isGood(backup) && {
								icon: DownloadSimpleIcon,
								label: text.download,
								onSelect: () => download(backup)
							},
							isGood(backup) &&
								backup.local &&
								!backup.stored &&
								Boolean(storage?.id) && {
									icon: CloudArrowUpIcon,
									label: text.send,
									onSelect: () => void actions.run('store', id)
								},
							status === 'failed' &&
								trigger !== 'upload' && {
									icon: ArrowsClockwiseIcon,
									label: text.tryAgain,
									onSelect: () => void actions.run('retry', id)
								},
							status === 'pending' && {
								icon: ProhibitIcon,
								label: text.cancel,
								onSelect: () => void actions.run('cancel', id)
							}
						],
						[
							!isBackupBusy(backup) && {
								icon: TrashIcon,
								label: text.remove.ask,
								isDanger: true,
								onSelect: () => onAsk(true)
							}
						]
					]}
				/>
			</span>
			{problem && (
				<div className="col-span-full py-2 pl-12">
					<Notice>{problem}</Notice>
				</div>
			)}
		</li>
	);
}

type DeleteQuestionProps = {
	backup: Backup;
	isLastGood: boolean;
	onDelete: () => Promise<void>;
	onClose: () => void;
};

/** Says where the copies are that go, and when nothing is left after that. */
export function DeleteQuestion({ backup, isLastGood, onDelete, onClose }: DeleteQuestionProps) {
	const { backups, common } = useTexts();
	const text = backups.remove;
	const refusals = useRefusals();
	const date = useShortDate();
	const { local, stored, app, environment, requested_at } = backup;
	const from = !isGood(backup)
		? text.nowhere
		: local && stored
			? text.both
			: stored
				? text.stored
				: text.here;
	return (
		<Question
			text={
				<Rich>
					{text.question(app.name, date(requested_at)) +
						from +
						(isLastGood ? ` ${text.last(backups.inEnvironment[environment])}` : '')}
				</Rich>
			}
			confirm={text.confirm}
			confirming={common.deleting}
			refusals={Object.fromEntries(
				Object.keys(refusals).map((code) => [code, text.refused(backups.errors[code][0])])
			)}
			onConfirm={onDelete}
			onCancel={onClose}
		/>
	);
}
