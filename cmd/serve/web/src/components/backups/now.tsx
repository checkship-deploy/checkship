'use client';

import {
	ArchiveIcon,
	CloudArrowUpIcon,
	CopyIcon,
	HardDriveIcon,
	HardDrivesIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { Place } from '@/components/overview/now-block';
import { Block, Ghosts, Pair, useAge } from '@/components/overview/parts';
import { TwoLines } from '@/components/ui/data-table';
import { Path, type Step } from '@/components/ui/path';
import { RowIcon } from '@/components/ui/row-icon';
import { isBackupBusy, type Backup } from '@/lib/app-queries';
import { copiesOf, isCancelled, isGood, nearStorage, usualSeconds, volumesIn } from '@/lib/backups';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/dates';
import { useApps, useBackupStorage, useTargets } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useNow } from '@/lib/use-now';
import { MARKS, State, useBackupState, useSize } from './parts';

/** What happens now, or happened last, and beside it where the copies are. */
export function BackupsNow({ backups }: { backups?: Backup[] }) {
	const { now: text, where } = useTexts().backups;
	const running = backups?.filter(({ status }) => status === 'running') ?? [];
	const waiting = backups?.filter(({ status }) => status === 'pending') ?? [];
	// The one that waits longest is next.
	const shown = running[0] ?? waiting.at(-1) ?? backups?.find((one) => !isCancelled(one));
	return (
		<Pair>
			<Block
				icon={ArchiveIcon}
				title={text.title}
				end={
					shown && (
						<p role="status" className="text-sm text-muted">
							{running.length > 0
								? text.copying(waiting.length)
								: waiting.length > 0
									? text.waits
									: text.quiet}
						</p>
					)
				}
			>
				{backups && shown ? (
					<Stage key={shown.id} backup={shown} backups={backups} />
				) : (
					<Ghosts count={3} className="h-11" />
				)}
			</Block>
			<Block icon={CopyIcon} title={where.title} className="flex flex-col">
				{backups ? <Where backups={backups} /> : <Ghosts count={3} className="h-11" />}
			</Block>
		</Pair>
	);
}

type ProgressProps = { backup: Backup; backups: Backup[] };

/** The clock of a backup that runs, beside its usual time, and a bar that fills up to it. */
function useProgress({ backup, backups }: ProgressProps) {
	const text = useTexts().backups.now;
	const isRunning = backup.status === 'running';
	const now = useNow(isRunning);
	const usual = usualSeconds(backups, backup.app.id, backup.environment);
	const passed = Math.max(0, (now - Date.parse(backup.started_at ?? backup.requested_at)) / 1000);
	const share = !usual ? 0 : Math.min(backup.step === 'storing' ? 98 : 96, (passed / usual) * 100);
	const note =
		usual === undefined ? '' : (passed > usual ? text.longer : text.about)(formatDuration(usual));
	return { clock: formatDuration(passed), note, share };
}

const Bar = ({ share, kind }: { share: number; kind: 'busy' | 'good' | 'bad' | 'none' }) => (
	<span
		aria-hidden="true"
		className={cn('block h-1.5', kind === 'bad' ? 'border border-danger' : 'bg-selected')}
	>
		{(kind === 'busy' || kind === 'good') && (
			<i
				className={cn('bar-moves block h-full', kind === 'busy' ? 'live-stripes' : 'bg-brand')}
				style={{ width: `${share}%` }}
			/>
		)}
	</span>
);

function Stage({ backup, backups }: ProgressProps) {
	const { backups: text, common } = useTexts();
	const { now: words, triggers } = text;
	const age = useAge();
	const size = useSize();
	const [icon, state] = useBackupState()(backup);
	const { clock, note, share } = useProgress({ backup, backups });
	const { data: storage } = useBackupStorage();
	const { id, app, environment, status, step, trigger, result, stop_containers } = backup;
	const isRunning = status === 'running';
	const isSending = isRunning && step === 'storing';
	const volumes = volumesIn(backup);

	const steps: Step[] = [
		{
			icon: <HardDriveIcon size={20} weight="duotone" aria-hidden="true" />,
			title:
				volumes.length > 2 ? text.volumes(volumes.length) : volumes.join(', ') || words.allVolumes,
			note: isRunning && !isSending && (stop_containers ? words.stopped : words.running)
		},
		{
			icon: <ArchiveIcon size={20} weight="duotone" aria-hidden="true" />,
			title: words.copied,
			note: result && size(result.size),
			way: {
				pending: 'unreachable' as const,
				running: isSending ? undefined : ('busy' as const),
				failed: 'broken' as const,
				succeeded: undefined
			}[status]
		}
	];
	if (storage?.mode !== 'local' || backup.stored) {
		steps.push({
			icon: <CloudArrowUpIcon size={20} weight="duotone" aria-hidden="true" />,
			title: words.stored,
			way: backup.stored
				? undefined
				: isSending
					? 'busy'
					: isGood(backup) && backup.store_error
						? 'broken'
						: 'unreachable'
		});
	}
	return (
		<div className="grid gap-4">
			<div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5">
				<RowIcon>{icon}</RowIcon>
				<TwoLines note={`${common.environments[environment]}, ${triggers[trigger].toLowerCase()}`}>
					<Link href={`/backups/${id}/`} className="font-medium underline-offset-4 hover:underline">
						{app.name}
					</Link>
				</TwoLines>
				<p className="grid justify-items-end whitespace-nowrap tabular-nums">
					<b className="text-2xl leading-7 font-semibold">
						{isRunning ? clock : result ? size(result.size) : state}
					</b>
					<span className="text-sm text-muted">
						{isRunning ? note : age(backup.finished_at ?? backup.requested_at)}
					</span>
				</p>
			</div>
			<Bar
				share={isRunning ? share : 100}
				kind={
					isRunning ? 'busy' : status === 'failed' ? 'bad' : isBackupBusy(backup) ? 'none' : 'good'
				}
			/>
			<div className="mt-2">
				<Path label={words.steps} steps={steps} />
			</div>
		</div>
	);
}

function Where({ backups }: { backups: Backup[] }) {
	const { where: text, count } = useTexts().backups;
	const size = useSize();
	const { data: storage } = useBackupStorage();
	const { data: targets } = useTargets();
	const { data: apps } = useApps();
	if (!storage) return <Ghosts count={3} className="h-11" />;

	const { here, stored, single } = copiesOf(backups);
	const isDown = storage.status === 'failed' || storage.problem;
	const isNear = nearStorage(storage, targets, apps) !== undefined;
	const target = targets?.find(({ id }) => id === storage.target_id)?.name ?? '…';
	return (
		<ul className="-my-2 grid flex-1 auto-rows-fr">
			<Place
				href="/backups/all/"
				icon={<HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />}
				title={text.here}
				empty={text.holds(here.count, size(here.size))}
			/>
			<Place
				href="/backups/storage/"
				icon={<CloudArrowUpIcon size={20} weight="duotone" aria-hidden="true" />}
				title={
					{ local: text.none, builtin: text.on(target), external: storage.bucket }[storage.mode]
				}
				empty={
					storage.mode === 'local' ? (
						<State of={[MARKS.warning, text.noneNote]} />
					) : isDown ? (
						<State of={[MARKS.bad, text.down]} />
					) : storage.status === 'configuring' ? (
						<State of={[MARKS.busy, text.settingUp]} />
					) : (
						text.holds(stored.count, size(stored.size))
					)
				}
			/>
			<Place
				href={single > 0 ? '/backups/all/?state=single' : '/backups/all/'}
				icon={<CopyIcon size={20} weight="duotone" aria-hidden="true" />}
				title={
					isNear && stored.count > 0
						? text.same
						: single > 0
							? text.single(single)
							: here.count > 0
								? text.both
								: count(0)
				}
				empty={
					isNear && stored.count > 0 ? (
						<State of={[MARKS.warning, text.sameNote]} />
					) : single > 0 ? (
						text.singleNote
					) : (
						text.bothNote
					)
				}
			/>
		</ul>
	);
}
