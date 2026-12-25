'use client';

import {
	ArchiveIcon,
	ArrowLeftIcon,
	ArrowRightIcon,
	ArrowsClockwiseIcon,
	ArrowsLeftRightIcon,
	ClockCounterClockwiseIcon,
	CloudArrowUpIcon,
	CubeIcon,
	DownloadSimpleIcon,
	FileArchiveIcon,
	FirstAidIcon,
	HardDriveIcon,
	HardDrivesIcon,
	KeyIcon,
	PathIcon,
	ProhibitIcon,
	TrashIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { TemplateLogo } from '@/components/apps/mark';
import {
	Alert,
	DetailHeader,
	DetailLoader,
	DetailSection,
	FoldSection
} from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Shares } from '@/components/overview/breakdown';
import { Stale } from '@/components/overview/overview';
import { Block, Ghosts, Pair } from '@/components/overview/parts';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { TwoLines } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { Notice } from '@/components/ui/notice';
import { Path, type Step } from '@/components/ui/path';
import { Copyable, KeyRow, KeyValues } from '@/components/ui/value';
import { ApiError } from '@/lib/api';
import { useAllBackups, useBackup, type Backup, type BackupDetail } from '@/lib/app-queries';
import {
	isCancelled,
	isGood as isGoodBackup,
	restoreToShow,
	secondsOf,
	volumesIn
} from '@/lib/backups';
import { formatDate, formatDuration } from '@/lib/dates';
import { useApps, useBackupStorage } from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import { useTexts } from '@/lib/texts';
import { useNow } from '@/lib/use-now';
import { DeleteQuestion, isLastGood } from './all-backups';
import {
	BackupsFailed,
	Hint,
	LeftOut,
	MARKS,
	State,
	useBackupActions,
	useBackupError,
	useBackupState,
	useHome,
	useIsDatabase,
	useRestoreState,
	useSize,
	Warn
} from './parts';
import { AppName } from './period';
import { Ruler, RulerScale } from './reach';
import { Restoring } from './restoring';

export function OneBackup() {
	const { backups: text } = useTexts();
	const { app, home, isNested } = useHome();
	const { backup: id } = useParams<{ backup: string }>();
	const query = useBackup(id);
	const { data, error } = query;

	if (
		(error instanceof ApiError && error.code === 'not_found') ||
		(data && app && data.app.id !== app)
	) {
		return (
			<DetailHeader
				isNested={isNested}
				title={text.notFound}
				actions={<ButtonLink href={isNested ? home : '/backups/all/'}>{text.tabs.all}</ButtonLink>}
			>
				{text.notFoundReason}
			</DetailHeader>
		);
	}
	if (!data) {
		return error ? <BackupsFailed title={text.notLoaded} query={query} /> : <DetailLoader />;
	}
	return (
		<>
			{query.isError && <Stale query={query} />}
			<Opened key={id} backup={data} />
		</>
	);
}

function Opened({ backup }: { backup: BackupDetail }) {
	const { backups: text, common, locale } = useTexts();
	const { home, isNested } = useHome();
	const router = useRouter();
	const note = useNote();
	const { data: apps = [] } = useApps();
	const { data: all = [] } = useAllBackups();
	const { run, remove, running, problem } = useBackupActions();
	const isDatabase = useIsDatabase();
	const now = useNow(true, 30_000);
	const [isAsking, setIsAsking] = useState(false);
	const { id, app, environment, status, trigger, restores, result } = backup;
	const isGood = isGoodBackup(backup);
	const restore = restoreToShow(restores, now);
	const ended = restores.filter((one) => one !== restore);
	const list = isNested ? home : '/backups/all/';
	const date = formatDate(backup.requested_at, locale, 'exact');
	const current = apps.find((one) => one.id === app.id);
	const template = current && templateOfApp(current);

	const remover = (
		<Button
			variant="danger"
			icon={<TrashIcon size={16} aria-hidden="true" />}
			onClick={() => setIsAsking(true)}
		>
			{text.remove.ask}
		</Button>
	);
	const actions = {
		pending: (
			<Button
				icon={<ProhibitIcon size={16} aria-hidden="true" />}
				isLoading={running === `cancel:${id}`}
				loadingLabel={text.cancelling}
				onClick={() => void run('cancel', id)}
			>
				{text.cancel}
			</Button>
		),
		running: undefined,
		failed: (
			<>
				{trigger !== 'upload' && (
					<Button
						variant={isNested || isCancelled(backup) ? 'secondary' : 'primary'}
						icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
						isLoading={running === `retry:${id}`}
						loadingLabel={text.starting}
						onClick={() => void run('retry', id)}
					>
						{text.tryAgain}
					</Button>
				)}
				{remover}
			</>
		),
		succeeded: (
			<>
				<ButtonLink
					href={`${home}${id}/restore/`}
					// Not where something else is more important: Deploy, or what a restore left to do.
					variant={
						isNested || (restore && restore.status !== 'succeeded') ? 'secondary' : 'primary'
					}
					icon={<ClockCounterClockwiseIcon size={16} aria-hidden="true" />}
				>
					{text.restore}
				</ButtonLink>
				{/* A file of the server, not a page. */}
				<ButtonLink
					isOutside
					download
					href={`/api/v1/backups/${id}/download`}
					icon={<DownloadSimpleIcon size={16} aria-hidden="true" />}
				>
					{text.download}
				</ButtonLink>
				{remover}
			</>
		)
	}[status];

	return (
		<>
			<DetailHeader
				isNested={isNested}
				title={isNested ? date : app.deleted ? `${app.name} ${text.deleted}` : app.name}
				mark={!isNested && template && <TemplateLogo template={template} size={28} />}
				actions={!isAsking && actions}
			>
				<span role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<span className="flex text-foreground">
						<State of={useBackupState()(backup)} />
					</span>
					<span className="text-foreground">{common.environments[environment]}</span>
					{!isNested && <span>{date}</span>}
					{text.triggers[trigger]}
				</span>
			</DetailHeader>
			{isAsking && (
				<Alert>
					<DeleteQuestion
						backup={backup}
						isLastGood={isLastGood(backup, all)}
						onDelete={async () => {
							await remove(id);
							note(text.remove.done, list);
							router.push(list);
						}}
						onClose={() => setIsAsking(false)}
					/>
				</Alert>
			)}
			{problem && (
				<Alert>
					<Notice>{problem.text}</Notice>
				</Alert>
			)}
			<Warnings
				backup={backup}
				isSending={running === `store:${id}`}
				onSend={() => void run('store', id)}
			/>
			{restore && <Restoring backup={id} restore={restore} />}
			<Way backup={backup} />
			<Pair>
				{status === 'failed' && !isCancelled(backup) ? (
					<ToDo code={backup.error_code ?? ''} />
				) : (
					<Holds backup={backup} />
				)}
				<Around backup={backup} now={now} />
			</Pair>
			{isGood && result?.skipped && result.skipped.length > 0 && (
				<DetailSection icon={WarningIcon} title={text.holds.leftOut}>
					<div className="-mt-4">
						<LeftOut mounts={result.skipped} />
					</div>
				</DetailSection>
			)}
			{ended.length > 0 && <RestoredTo restores={ended} />}
			{isGood && isDatabase(app.id) && (
				<DetailSection label={text.details.title}>
					<div className="max-w-[80ch]">
						<Hint icon={<KeyIcon size={16} aria-hidden="true" className="text-muted" />}>
							{text.keepsPassword}
						</Hint>
					</div>
				</DetailSection>
			)}
			<Details backup={backup} />
		</>
	);
}

type WarningsProps = { backup: Backup; isSending: boolean; onSend: () => void };

/** Why this backup is less safe than it looks. */
function Warnings({ backup, isSending, onSend }: WarningsProps) {
	const text = useTexts().backups;
	const errorOf = useBackupError();
	const { data: storage } = useBackupStorage();
	const { local, stored, storage_id, store_error, not_running } = backup;
	const former = storage?.former.find(({ id }) => id === storage_id);
	const isUnsent = isGoodBackup(backup) && local && !stored && !store_error && storage?.id;
	const isElsewhere = isGoodBackup(backup) && stored && storage && storage_id !== storage.id;
	const see = (
		<ButtonLink size="compact" href="/backups/storage/">
			{text.seeStorage}
		</ButtonLink>
	);
	return (
		<>
			{((isGoodBackup(backup) && store_error && local) || isUnsent) && (
				<Warn
					action={
						<Button
							size="compact"
							icon={<CloudArrowUpIcon size={16} aria-hidden="true" />}
							isLoading={isSending}
							loadingLabel={text.sending}
							onClick={onSend}
						>
							{store_error ? text.sendAgain : text.send}
						</Button>
					}
				>
					{store_error ? text.onlyHere(errorOf(store_error)[0]) : text.notSent}
				</Warn>
			)}
			{isElsewhere &&
				(former ? (
					<Warn icon={former.error_code ? undefined : MARKS.busy} action={see}>
						{former.error_code ? text.formerFailed(errorOf(former.error_code)[0]) : text.former}
					</Warn>
				) : (
					!local && (
						<Warn icon={MARKS.bad} action={see}>
							{text.lost}
						</Warn>
					)
				))}
			{not_running.length > 0 && (
				<Warn
					icon={MARKS.bad}
					action={
						!backup.app.deleted && (
							<ButtonLink size="compact" href={`/apps/${backup.app.id}/`}>
								{text.attention.openApp}
							</ButtonLink>
						)
					}
				>
					{text.notRunning(not_running.join(', '))}
				</Warn>
			)}
		</>
	);
}

/** From the volumes to the copies that are kept, and where it stopped. */
function Way({ backup }: { backup: Backup }) {
	const { backups } = useTexts();
	const { way: text } = backups;
	const errorOf = useBackupError();
	const size = useSize();
	const { data: storage } = useBackupStorage();
	const { status, step, trigger, result, target, stored, local, store_error } = backup;
	const isUpload = trigger === 'upload';
	const isGood = isGoodBackup(backup);
	const isSending = status === 'running' && step === 'storing';
	const names = volumesIn(backup);
	const isKnown = storage !== undefined;

	const steps: Step[] = [
		{
			icon: isUpload ? (
				<FileArchiveIcon size={20} weight="duotone" aria-hidden="true" />
			) : (
				<HardDriveIcon size={20} weight="duotone" aria-hidden="true" />
			),
			title: isUpload
				? text.file
				: names.length > 2
					? backups.volumes(names.length)
					: names.join(', ') || text.all,
			note: isUpload ? undefined : target.name
		},
		{
			icon: <ArchiveIcon size={20} weight="duotone" aria-hidden="true" />,
			...(isGood || isSending
				? { title: text.copied, note: result && size(result.size) }
				: {
						pending: { title: text.toCopy, way: 'unreachable' as const },
						running: {
							title: text.copying,
							note: backup.stop_containers ? text.again : text.runs,
							way: 'busy' as const
						},
						failed: {
							title: text.notCopied,
							way: isCancelled(backup) ? ('unreachable' as const) : ('broken' as const)
						},
						succeeded: { title: text.copied }
					}[status])
		},
		{
			icon: <HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />,
			title: isGood && !local ? text.removed : text.here,
			way: isGood && local ? undefined : isSending ? undefined : 'unreachable'
		}
	];
	// Where one was never chosen it is still shown: that is what is missing.
	if (stored || isKnown) {
		const hasNone = !stored && !store_error && (isGood || storage?.mode === 'local');
		steps.push({
			icon: <CloudArrowUpIcon size={20} weight="duotone" aria-hidden="true" />,
			title: isSending
				? text.sending
				: hasNone || (isGood && !stored)
					? text.notStored
					: text.stored,
			note: hasNone
				? isGood && !isSending && (storage?.mode === 'local' ? text.noStorage : text.notSent)
				: store_error && errorOf(store_error)[0],
			way: stored ? undefined : isSending ? 'busy' : store_error ? 'broken' : 'unreachable'
		});
	}
	return (
		<DetailSection icon={PathIcon} title={status === 'running' ? text.now : text.title}>
			<Path label={text.title} steps={steps} />
		</DetailSection>
	);
}

function Holds({ backup }: { backup: Backup }) {
	const { backups, locale } = useTexts();
	const { holds: text } = backups;
	const size = useSize();
	const { result } = backup;
	const names = volumesIn(backup);
	const all = (result?.volumes ?? []).reduce((sum, one) => sum + one.size, 0);
	return (
		<Block icon={CubeIcon} title={text.title}>
			{result ? (
				<Shares
					all={all}
					format={size}
					rows={result.volumes
						.toSorted((a, b) => b.size - a.size)
						.map(({ key, size, files }) => ({
							key,
							name: key,
							note: text.files(files.toLocaleString(locale), files === 1),
							count: size,
							parts: [{ count: size, className: 'bg-brand' }]
						}))}
				/>
			) : (
				<p className="text-muted">
					{isCancelled(backup) ? text.nothing : text.willHold(names.join(', ') || text.everything)}
				</p>
			)}
		</Block>
	);
}

function ToDo({ code }: { code: string }) {
	const text = useTexts().backups.todo;
	const [what, todo] = useBackupError()(code);
	return (
		<Block icon={FirstAidIcon} title={text.title}>
			<div className="flex gap-3">
				<span className="mt-0.5">{MARKS.bad}</span>
				<div className="grid min-w-0 gap-1">
					<b className="font-semibold">{what}</b>
					<p className="max-w-[60ch] text-muted">
						{todo} {text.untouched}
					</p>
					{code && <code className="mt-2 font-mono text-sm text-muted">{code}</code>}
				</div>
			</div>
		</Block>
	);
}

/** The others of the same environment. */
function Around({ backup, now }: { backup: Backup; now: number }) {
	const text = useTexts().backups.around;
	const { home } = useHome();
	const { data: all } = useAllBackups();
	const own = all?.filter(
		({ app, environment }) => app.id === backup.app.id && environment === backup.environment
	);
	const settled = own?.filter(
		(one) => isGoodBackup(one) || (one.status === 'failed' && !isCancelled(one))
	);
	const at = settled?.findIndex(({ id }) => id === backup.id) ?? -1;
	const [newer, older] = settled && at >= 0 ? [settled[at - 1], settled[at + 1]] : [];
	const step = (to: Backup | undefined, label: string, isBack: boolean) => {
		const props = {
			size: 'compact' as const,
			children: (
				<span className="flex items-center gap-2">
					{isBack && <ArrowLeftIcon size={16} aria-hidden="true" />}
					{label}
					{!isBack && <ArrowRightIcon size={16} aria-hidden="true" />}
				</span>
			)
		};
		return to ? (
			<ButtonLink href={`${home}${to.id}/`} {...props} />
		) : (
			<Button isDisabled {...props} />
		);
	};
	return (
		<Block
			icon={ArrowsLeftRightIcon}
			title={text.title}
			end={
				at === 0 &&
				isGoodBackup(backup) &&
				!backup.app.deleted && <span className="text-sm text-muted">{text.newest}</span>
			}
		>
			{backup.app.deleted && <p className="mb-5 text-muted">{text.gone}</p>}
			{own ? (
				<>
					<RulerScale className="mb-1.5" />
					{/* Half a dot of room at the end. */}
					<Ruler backups={own} now={now} home={home} current={backup.id} className="mr-1.5 h-10" />
					<div className="mt-4 flex justify-between gap-3">
						{step(older, text.older, true)}
						{step(newer, text.newer, false)}
					</div>
				</>
			) : (
				<Ghosts count={2} />
			)}
		</Block>
	);
}

function RestoredTo({ restores }: { restores: BackupDetail['restores'] }) {
	const { backups, common } = useTexts();
	const { restoredTo: text } = backups;
	const errorOf = useBackupError();
	const stateOf = useRestoreState();
	return (
		<DetailSection icon={ClockCounterClockwiseIcon} title={text.title}>
			<ul className="-my-2 grid">
				{restores.map((restore) => {
					const { id, app, environment, status, error_code, snapshot_first, requested_at } =
						restore;
					return (
						<li
							key={id}
							className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-line py-2 not-first:border-t @min-[40rem]:grid-cols-[minmax(0,1fr)_10rem_8rem]"
						>
							<TwoLines
								note={
									status === 'failed' && !isCancelled(restore)
										? errorOf(error_code ?? '')[0]
										: snapshot_first
											? text.safety
											: text.noSafety
								}
							>
								{app.deleted ? (
									<span className="font-medium">
										<AppName app={app} />
									</span>
								) : (
									<Link
										href={`/apps/${app.id}/`}
										className="font-medium underline-offset-4 hover:underline"
									>
										{app.name}
									</Link>
								)}{' '}
								<span className="text-muted">{common.environments[environment]}</span>
							</TwoLines>
							<State of={stateOf(restore)} />
							<span className="text-right text-sm text-muted @max-[40rem]:col-span-2 @max-[40rem]:text-left">
								<DateTime value={requested_at} />
							</span>
						</li>
					);
				})}
			</ul>
		</DetailSection>
	);
}

function Details({ backup }: { backup: Backup }) {
	const { backups, locale } = useTexts();
	const { details: text } = backups;
	const { id, result, target, trigger, requested_by, requested_at, error_code } = backup;
	const seconds = secondsOf(backup);
	return (
		<FoldSection title={text.title}>
			<KeyValues>
				<KeyRow name={text.by}>{requested_by.email}</KeyRow>
				<KeyRow name={text.at}>{formatDate(requested_at, locale, 'exact')}</KeyRow>
				{seconds > 0 && <KeyRow name={text.took}>{formatDuration(seconds)}</KeyRow>}
				{trigger !== 'upload' && (
					<>
						{target.name && <KeyRow name={text.from}>{target.name}</KeyRow>}
						<KeyRow name={text.containers}>
							{backup.stop_containers ? text.stopped : text.running}
						</KeyRow>
					</>
				)}
				{result && (
					<KeyRow name="SHA-256">
						<Copyable name={text.checksum} value={result.sha256} />
					</KeyRow>
				)}
				{error_code && !isCancelled(backup) && (
					<KeyRow name={text.code}>
						<code className="font-mono text-sm">{error_code}</code>
					</KeyRow>
				)}
				<KeyRow name="ID">
					<code className="font-mono text-sm [overflow-wrap:anywhere]">{id}</code>
				</KeyRow>
			</KeyValues>
		</FoldSection>
	);
}
