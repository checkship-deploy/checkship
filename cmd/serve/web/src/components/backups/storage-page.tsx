'use client';

import {
	CloudArrowUpIcon,
	GearSixIcon,
	HardDriveIcon,
	HardDrivesIcon,
	KeyIcon,
	LifebuoyIcon,
	SwapIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { DetailSection, FoldSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Stale } from '@/components/overview/overview';
import { Ghosts, Strip } from '@/components/overview/parts';
import { Button } from '@/components/ui/button';
import { TwoLines } from '@/components/ui/data-table';
import { Path } from '@/components/ui/path';
import { SettingForm, SettingRow } from '@/components/ui/setting-row';
import { TickBox } from '@/components/ui/tick-box';
import { KeyRow, KeyValues } from '@/components/ui/value';
import { api, ApiError } from '@/lib/api';
import { useAllBackups, type Backup } from '@/lib/app-queries';
import { copiesOf, isGood, nearStorage } from '@/lib/backups';
import {
	useApps,
	useBackupStorage,
	useTargets,
	type BackupStorage,
	type Target
} from '@/lib/queries';
import { providerOf } from '@/lib/storage';
import { usesOf } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import {
	BackupsFailed,
	BackupsHeader,
	MARKS,
	State,
	useBackupError,
	useRefusals,
	useSize,
	Warn
} from './parts';
import { StorageEditor } from './storage-editor';
import { usePlaces } from './use-places';

/** Where copies go besides this server, whether that works, and what it saves someone from. */
export function StoragePage() {
	const text = useTexts().backups;
	const query = useBackupStorage();
	const { data: storage } = query;
	const { data: backups } = useAllBackups();

	if (!storage && query.errorUpdateCount > 0) {
		return <BackupsFailed title={text.storage.failed} query={query} />;
	}
	return (
		<>
			<BackupsHeader tab="storage" />
			{storage && backups ? (
				<>
					{query.isError && <Stale query={query} />}
					<Opened storage={storage} backups={backups} />
				</>
			) : (
				[2, 3].map((count) => (
					<Strip key={count} className="px-(--gutter) py-(--header-space)">
						<Ghosts count={count} className="h-11" />
					</Strip>
				))
			)}
		</>
	);
}

type OpenedProps = { storage: BackupStorage; backups: Backup[] };

function Opened({ storage, backups }: OpenedProps) {
	const { backups: words } = useTexts();
	const text = words.storage;
	const errorOf = useBackupError();
	const size = useSize();
	const { data: targets } = useTargets();
	const { data: apps } = useApps();
	const { found } = usePlaces(backups);
	const [open, setOpen] = useState<'where' | 'keep'>();
	const { mode, status, problem, error_code, former } = storage;
	const isFar = mode !== 'local';
	const isDown = isFar && (status === 'failed' || Boolean(problem));
	const isSettingUp = isFar && status === 'configuring';
	const { here, stored } = copiesOf(backups);
	const moving = former.reduce((sum, { copies }) => sum + copies, 0);
	const target = targets?.find(({ id }) => id === storage.target_id);
	const place = {
		local: text.second,
		builtin: words.where.on(target?.name ?? '…'),
		external: storage.bucket
	}[mode];
	const [why, todo] = errorOf(problem ?? error_code ?? '');
	const provider = providerOf(storage).name;

	const state: [ReactNode, string] = isDown
		? [MARKS.bad, text.down]
		: isSettingUp
			? [MARKS.busy, text.settingUp]
			: moving > 0
				? [MARKS.busy, text.moving(moving)]
				: isFar
					? [MARKS.good, text.working]
					: [MARKS.warning, text.noSecond];

	return (
		<>
			{isDown && (
				<Warn
					icon={MARKS.bad}
					action={
						open !== 'where' && (
							<Button size="compact" onClick={() => setOpen('where')}>
								{text.changeIt}
							</Button>
						)
					}
				>
					{status === 'failed' && mode === 'builtin'
						? `${text.setUpFailed} ${why}. ${todo} ${text.problemNote}`
						: `${text.problem} ${why}. ${todo} ${text.problemNote}`}
				</Warn>
			)}
			<DetailSection label={words.where.title}>
				<div className="py-3">
					<Path
						label={words.where.title}
						steps={[
							{
								icon: <HardDriveIcon size={20} weight="duotone" aria-hidden="true" />,
								title: text.volumes,
								note: found && words.environments(found.places.length)
							},
							{
								icon: <HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />,
								title: text.here,
								note: words.where.holds(here.count, size(here.size))
							},
							{
								icon: <CloudArrowUpIcon size={20} weight="duotone" aria-hidden="true" />,
								title: place,
								note: !isFar
									? text.notChosen
									: isSettingUp
										? text.soon
										: words.where.holds(stored.count, size(stored.size)),
								way: !isFar
									? 'unreachable'
									: isDown
										? 'broken'
										: isSettingUp || moving > 0
											? 'busy'
											: undefined
							}
						]}
					/>
				</div>
			</DetailSection>
			<DetailSection icon={GearSixIcon} title={text.settings}>
				<div className="-my-3.5">
					<SettingRow
						isWide
						isPrimary={!isFar}
						icon={CloudArrowUpIcon}
						label={text.where}
						button={isFar ? undefined : text.setUp}
						value={
							<span role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1">
								<span className="text-foreground">
									<State of={state} />
								</span>
								{mode === 'local' && text.onlyHere}
								{mode === 'builtin' && text.own(target?.name ?? '…')}
								{mode === 'external' && (
									<span>
										{provider && `${provider}, `}
										<code className="font-mono">{storage.endpoint}</code>
									</span>
								)}
							</span>
						}
						isOpen={open === 'where'}
						onOpen={isSettingUp ? undefined : () => setOpen('where')}
						onClose={() => setOpen(undefined)}
					>
						<StorageEditor
							storage={storage}
							copies={backups.filter(({ stored }) => stored).length}
							place={isFar ? place : text.oldPlace}
							onClose={() => setOpen(undefined)}
						/>
					</SettingRow>
					{isFar && (
						<SettingRow
							icon={HardDrivesIcon}
							label={text.keep}
							value={
								!storage.keep_local
									? text.keepsNot
									: nearStorage(storage, targets, apps) !== undefined
										? text.keepsHere
										: text.keeps
							}
							isOpen={open === 'keep'}
							onOpen={isSettingUp ? undefined : () => setOpen('keep')}
							onClose={() => setOpen(undefined)}
						>
							<KeepEditor
								storage={storage}
								copies={here.count}
								onClose={() => setOpen(undefined)}
							/>
						</SettingRow>
					)}
				</div>
			</DetailSection>
			{former.length > 0 && <Former storage={storage} targets={targets} />}
			<Lost storage={storage} backups={backups} target={target} place={place} isDown={isDown} />
			<FoldSection title={text.images}>
				<KeyValues>
					{[
						[text.helperImage, storage.helper_image],
						[text.storageImage, storage.image]
					].map(([name, image]) => (
						<KeyRow key={name} name={name}>
							<code className="font-mono text-sm [overflow-wrap:anywhere]">{image}</code>
						</KeyRow>
					))}
				</KeyValues>
				<p className="text-sm text-muted">{text.imagesNote}</p>
			</FoldSection>
		</>
	);
}

type KeepEditorProps = { storage: BackupStorage; copies: number; onClose: () => void };

function KeepEditor({ storage, copies, onClose }: KeepEditorProps) {
	const text = useTexts().backups.storage;
	const client = useQueryClient();
	const note = useNote();
	const refusals = useRefusals();
	const notSaved = useNotSaved();
	const [isKept, setIsKept] = useState(storage.keep_local);
	const { mode, target_id, endpoint, region, bucket, prefix, access_key, use_ssl, path_style } =
		storage;
	const { problems, isBusy, submit } = useSubmit<never>({
		check: () => ({}),
		send: async () => {
			await api('PUT', '/backup-storage', {
				mode,
				keep_local: isKept,
				...(mode === 'builtin' && { target_id }),
				...(mode === 'external' && {
					// Without a secret the saved one stays.
					external: {
						endpoint,
						region,
						bucket,
						prefix,
						access_key,
						secret_key: '',
						use_ssl,
						path_style
					}
				})
			});
			await client.invalidateQueries({ queryKey: ['backup-storage'] });
			note(text.saved);
			onClose();
		},
		explain: (error) => ({ form: refusals[error.code] ?? notSaved(error) })
	});
	return (
		<SettingForm onSubmit={submit} onCancel={onClose} isBusy={isBusy} problem={problems.form}>
			<TickBox
				label={text.keep}
				hint={isKept ? text.keepOn : text.keepOff(copies)}
				isTicked={isKept}
				onChange={setIsKept}
			/>
		</SettingForm>
	);
}

type FormerProps = { storage: BackupStorage; targets?: Target[] };

/** What is still in the place used before. It leaves the page once all of it has moved. */
function Former({ storage, targets }: FormerProps) {
	const { backups } = useTexts();
	const text = backups.storage;
	const errorOf = useBackupError();
	const refusals = useRefusals();
	const notSaved = useNotSaved();
	const client = useQueryClient();
	const [isBusy, setIsBusy] = useState(false);
	const [problem, setProblem] = useState<string>();
	const { former } = storage;

	const move = async () => {
		if (isBusy) return;
		setIsBusy(true);
		setProblem(undefined);
		try {
			await api('POST', '/backup-storage/move');
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			setProblem(refusals[error.code] ?? notSaved(error));
		}
		await Promise.all(
			['backup-storage', 'jobs'].map((topic) => client.invalidateQueries({ queryKey: [topic] }))
		);
		setIsBusy(false);
	};

	return (
		<DetailSection
			icon={SwapIcon}
			title={text.formerTitle}
			end={
				former.some(({ error_code }) => error_code) && (
					<Button
						size="compact"
						isLoading={isBusy}
						loadingLabel={backups.starting}
						onClick={() => void move()}
					>
						{text.tryNow}
					</Button>
				)
			}
		>
			<div className="grid gap-4">
				<ul className="-my-2 grid">
					{former.map(({ id, target_id, copies, error_code }) => {
						const target = targets?.find((one) => one.id === target_id);
						const [why, todo] = errorOf(error_code ?? '');
						return (
							<li
								key={id}
								className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 border-line py-2 not-first:border-t"
							>
								<TwoLines
									canWrap
									note={
										error_code ? (
											<span className="flex gap-2">
												{MARKS.bad}
												<span>
													{why}. {todo}
												</span>
											</span>
										) : (
											text.formerOnTheWay
										)
									}
								>
									<span className="font-medium">
										{target_id ? backups.where.on(target?.name ?? '…') : text.formerBucket}
									</span>
								</TwoLines>
								<span className="tabular-nums">{text.formerLeft(copies)}</span>
							</li>
						);
					})}
				</ul>
				<NotSaved>{problem}</NotSaved>
				<p className="max-w-[75ch] text-sm text-muted">{text.formerNote}</p>
			</div>
		</DetailSection>
	);
}

type LostProps = OpenedProps & { target?: Target; place: string; isDown: boolean };

/** What is left after each kind of loss, with the copies there are now. */
function Lost({ storage, backups, target, place, isDown }: LostProps) {
	const { lost: text } = useTexts().backups.storage;
	const { data: apps = [] } = useApps();
	const { data: targets } = useTargets();
	const isFar = storage.mode !== 'local';
	const isNear = nearStorage(storage, targets, apps) !== undefined;
	const { here, stored } = copiesOf(backups);
	const count = backups.filter(isGood).length;
	const missing = backups.filter((one) => isGood(one) && !one.stored).length;
	const uses = target && !isNear ? usesOf(apps, target.id).length : 0;

	const rows: [icon: ReactNode, what: string, then: string][] = [
		[count > 0 ? MARKS.good : MARKS.warning, text.app, text.appNote(count)],
		[
			!isFar || isNear ? MARKS.bad : isDown || missing > 0 ? MARKS.warning : MARKS.good,
			text.server,
			!isFar
				? text.serverAll
				: isNear
					? text.serverSame
					: isDown
						? text.serverDown
						: text.serverSurvive(stored.count, place, missing)
		]
	];
	if (uses > 0) {
		rows.push([
			here.count > 0 ? MARKS.warning : MARKS.bad,
			text.target(target!.name),
			here.count > 0 ? text.targetKept(uses) : text.targetGone(uses)
		]);
	} else if (isFar) {
		rows.push([
			here.count > 0 ? MARKS.good : MARKS.warning,
			text.storage,
			here.count > 0 ? text.storageKept(here.count) : text.storageGone
		]);
	}
	rows.push([
		<KeyIcon key="key" size={16} aria-hidden="true" className="text-muted" />,
		text.install,
		text.installNote
	]);
	return (
		<DetailSection icon={LifebuoyIcon} title={text.title}>
			<ul className="-my-3.5 grid">
				{rows.map(([icon, what, then]) => (
					<li
						key={what}
						className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-3.5 gap-y-1 border-line py-3.5 not-first:border-t @min-[48rem]:grid-cols-[1rem_15rem_minmax(0,1fr)]"
					>
						<span className="mt-0.5">{icon}</span>
						<b className="font-medium">{what}</b>
						<span className="text-muted @max-[48rem]:col-start-2">{then}</span>
					</li>
				))}
			</ul>
		</DetailSection>
	);
}
