'use client';

import {
	ArchiveIcon,
	ArrowsClockwiseIcon,
	ClockCounterClockwiseIcon,
	CloudArrowUpIcon,
	CubeIcon,
	DownloadSimpleIcon,
	HardDriveIcon,
	PathIcon,
	TrashIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import {
	Alert,
	DetailHeader,
	DetailLoader,
	DetailSection,
	FoldSection
} from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { LoadFailed } from '@/components/states/problems';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { TwoLines } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { Notice } from '@/components/ui/notice';
import { Path, type Step } from '@/components/ui/path';
import { Question } from '@/components/ui/question';
import { Shares } from '@/components/ui/shares';
import { Copyable, KeyRow, KeyValues } from '@/components/ui/value';
import { api, ApiError } from '@/lib/api';
import { isBackupBusy, useBackup, type BackupDetail } from '@/lib/app-queries';
import { formatBytes } from '@/lib/backups';
import { formatDate, formatDuration } from '@/lib/dates';
import { useTexts } from '@/lib/texts';
import { BackupState, LeftOut, RestoreState, useBackupError } from './state';

export function BackupPage() {
	const { backups: text } = useTexts().apps;
	const { app } = useCurrentApp();
	const { backup: id } = useParams<{ backup: string }>();
	const { data, error, isFetching, refetch } = useBackup(id);

	if (
		(error instanceof ApiError && error.code === 'not_found') ||
		(data && data.app.id !== app.id)
	) {
		return (
			<DetailHeader
				isNested
				title={text.notFound}
				actions={<ButtonLink href={`/apps/${app.id}/backups/`}>{text.all}</ButtonLink>}
			>
				{text.notFoundReason}
			</DetailHeader>
		);
	}
	if (!data) {
		return error ? (
			<LoadFailed
				isNested
				title={text.notLoaded}
				reason={text.failedReason}
				isRetrying={isFetching}
				onRetry={refetch}
			/>
		) : (
			<DetailLoader />
		);
	}
	return <Opened key={id} backup={data} />;
}

function Opened({ backup }: { backup: BackupDetail }) {
	const { apps, common, locale } = useTexts();
	const text = apps.backups;
	const errorOf = useBackupError();
	const { app } = useCurrentApp();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const [isAsking, setIsAsking] = useState(false);
	const [busy, setBusy] = useState<'retry' | 'store'>();
	const [problem, setProblem] = useState<string>();
	const { id, status, result, store_error, error_code, restores } = backup;
	const isGood = status === 'succeeded';
	const list = `/apps/${app.id}/backups/`;

	const refresh = () =>
		Promise.all([
			client.invalidateQueries({ queryKey: ['backups', id] }),
			client.invalidateQueries({ queryKey: ['apps', app.id, 'backups'] })
		]);
	const run = async (action: 'retry' | 'store') => {
		setBusy(action);
		setProblem(undefined);
		try {
			await api('POST', `/backups/${id}/${action}`);
			await refresh();
			if (action === 'store') note(text.sent);
		} catch (error) {
			setProblem(errorOf((error as ApiError).code));
		}
		setBusy(undefined);
	};
	const remove = async () => {
		await api('DELETE', `/backups/${id}`);
		router.push(list);
		note(text.remove.done, list);
		client.removeQueries({ queryKey: ['backups', id] });
		await client.invalidateQueries({ queryKey: ['apps', app.id, 'backups'] });
	};

	return (
		<>
			<DetailHeader
				isNested
				title={formatDate(backup.requested_at, locale, 'exact')}
				actions={
					!isAsking &&
					!isBackupBusy(backup) && (
						<>
							{isGood && (
								<>
									<ButtonLink
										href={`${list}${id}/restore/`}
										icon={<ClockCounterClockwiseIcon size={16} aria-hidden="true" />}
									>
										{text.restore}
									</ButtonLink>
									{/* A file of the server, not a page. */}
									<ButtonLink
										isOld
										download
										href={`/api/v1/backups/${id}/download`}
										icon={<DownloadSimpleIcon size={16} aria-hidden="true" />}
									>
										{text.download}
									</ButtonLink>
								</>
							)}
							{status === 'failed' && (
								<Button
									icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
									isLoading={busy === 'retry'}
									loadingLabel={text.trying}
									onClick={() => void run('retry')}
								>
									{text.tryAgain}
								</Button>
							)}
							<Button
								variant="danger"
								icon={<TrashIcon size={16} aria-hidden="true" />}
								onClick={() => setIsAsking(true)}
							>
								{text.remove.ask}
							</Button>
						</>
					)
				}
			>
				<span role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<span className="flex text-foreground">
						<BackupState backup={backup} />
					</span>
					<span className="text-foreground">{common.environments[backup.environment]}</span>
					{text.triggers[backup.trigger]}
				</span>
			</DetailHeader>
			{isAsking && (
				<Alert>
					<Question
						text={text.remove.question}
						confirm={text.remove.confirm}
						confirming={common.deleting}
						refusals={text.errors}
						onConfirm={remove}
						onCancel={() => setIsAsking(false)}
					/>
				</Alert>
			)}
			{problem && (
				<Alert>
					<Notice>{problem}</Notice>
				</Alert>
			)}
			{error_code && status === 'failed' && (
				<DetailSection
					icon={WarningIcon}
					title={text.wrong}
					end={<code className="font-mono text-sm text-muted">{error_code}</code>}
				>
					<p className="max-w-[65ch]">{errorOf(error_code)}</p>
				</DetailSection>
			)}
			{isGood && store_error && (
				<Alert>
					<p className="flex max-w-[65ch] flex-1 basis-80 gap-3">
						<WarningIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-warning" />
						{text.onlyHere(errorOf(store_error))}
					</p>
					{backup.local && (
						<Button
							size="compact"
							icon={<CloudArrowUpIcon size={16} aria-hidden="true" />}
							isLoading={busy === 'store'}
							loadingLabel={text.sending}
							onClick={() => void run('store')}
						>
							{text.sendAgain}
						</Button>
					)}
				</Alert>
			)}
			<Way backup={backup} />
			{result && (
				<>
					<DetailSection icon={CubeIcon} title={text.holds}>
						<Shares
							items={result.volumes
								.toSorted((a, b) => b.size - a.size)
								.map(({ key, size, files }) => ({
									name: key,
									value: size,
									text: formatBytes(size, locale),
									note: text.files(files.toLocaleString(locale), files === 1)
								}))}
						/>
					</DetailSection>
					{result.skipped && result.skipped.length > 0 && (
						<DetailSection icon={WarningIcon} title={text.leftOut}>
							<div className="-mt-4">
								<LeftOut mounts={result.skipped} />
							</div>
						</DetailSection>
					)}
				</>
			)}
			{isGood && (
				<DetailSection icon={ClockCounterClockwiseIcon} title={text.restoredTo}>
					{restores.length === 0 ? (
						<p className="text-muted">{text.neverRestored}</p>
					) : (
						<ul className="-my-2 grid">
							{restores.map((restore) => (
								<li
									key={restore.id}
									className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-line py-2 not-first:border-t @min-[40rem]:grid-cols-[minmax(0,1fr)_auto_8rem]"
								>
									<TwoLines
										note={
											restore.error_code
												? errorOf(restore.error_code)
												: (restore.restored.length ? restore.restored : restore.volumes).join(', ')
										}
									>
										{restore.app.deleted ? (
											<>
												<span className="font-medium">{restore.app.name}</span> ({text.deletedApp})
											</>
										) : (
											<Link
												href={`/apps/${restore.app.id}/`}
												className="font-medium underline-offset-4 hover:underline"
											>
												{restore.app.name}
											</Link>
										)}{' '}
										<span className="text-muted">{common.environments[restore.environment]}</span>
									</TwoLines>
									<RestoreState status={restore.status} />
									<span className="text-right text-sm text-muted @max-[40rem]:col-span-2 @max-[40rem]:text-left">
										<DateTime value={restore.requested_at} />
									</span>
								</li>
							))}
						</ul>
					)}
				</DetailSection>
			)}
			<Details backup={backup} />
		</>
	);
}

/** From the volumes to the copies that are kept, and where it stopped. */
function Way({ backup }: { backup: BackupDetail }) {
	const { apps, locale } = useTexts();
	const { way: text, volumes } = apps.backups;
	const { status, result, target, stored, local, store_error, finished_at } = backup;
	const isGood = status === 'succeeded';
	const names = result?.volumes.map(({ key }) => key) ?? backup.volumes;
	const took =
		finished_at &&
		formatDuration((Date.parse(finished_at) - Date.parse(backup.requested_at)) / 1000);

	const copied: Step = {
		icon: <ArchiveIcon size={20} weight="duotone" aria-hidden="true" />,
		title: text.copied,
		...{
			pending: { note: text.notYet, way: 'unreachable' as const },
			running: {
				note: backup.stop_containers ? text.meanwhile : text.whileRunning,
				way: 'busy' as const
			},
			failed: { note: text.stopped, way: 'broken' as const },
			succeeded: {
				note: [result && formatBytes(result.size, locale), took].filter(Boolean).join(', ')
			}
		}[status]
	};
	const icon = <CloudArrowUpIcon size={20} weight="duotone" aria-hidden="true" />;
	const end: Step = !isGood
		? { icon, title: text.stored, way: 'unreachable' }
		: store_error
			? { icon, title: text.notStored, way: 'broken' }
			: stored
				? { icon, title: text.stored, note: local && text.second }
				: {
						icon: <HardDriveIcon size={20} weight="duotone" aria-hidden="true" />,
						title: text.kept,
						note: text.keptNote
					};

	return (
		<DetailSection icon={PathIcon} title={text.title}>
			<Path
				label={text.title}
				steps={[
					{
						icon: <HardDriveIcon size={20} weight="duotone" aria-hidden="true" />,
						title: names.length > 2 ? volumes(names.length) : names.join(', ') || 'Volumes',
						note: target.name
					},
					copied,
					end
				]}
			/>
			{isGood && stored && !local && (
				<p className="mt-5 max-w-[75ch] text-sm text-muted">{text.removed}</p>
			)}
		</DetailSection>
	);
}

function Details({ backup }: { backup: BackupDetail }) {
	const { apps, locale } = useTexts();
	const { details: text } = apps.backups;
	const { result, local, stored, finished_at, target, app } = backup;
	const date = (value: string) => formatDate(value, locale, 'exact');
	return (
		<FoldSection title={text.title}>
			<KeyValues>
				<KeyRow name={text.by}>{backup.requested_by.email}</KeyRow>
				{backup.trigger !== 'upload' && (
					<KeyRow name={text.from}>{[app.name, target.name].filter(Boolean).join(', ')}</KeyRow>
				)}
				<KeyRow name={text.requested}>{date(backup.requested_at)}</KeyRow>
				{result && (
					<>
						{finished_at && <KeyRow name={text.finished}>{date(finished_at)}</KeyRow>}
						<KeyRow name={text.kept}>
							{local && stored ? text.both : stored ? text.stored : text.local}
						</KeyRow>
						<KeyRow name="SHA-256">
							<Copyable name={text.checksum} value={result.sha256} />
						</KeyRow>
					</>
				)}
				{backup.error_code && (
					<KeyRow name={text.code}>
						<code className="font-mono text-sm">{backup.error_code}</code>
					</KeyRow>
				)}
			</KeyValues>
		</FoldSection>
	);
}
