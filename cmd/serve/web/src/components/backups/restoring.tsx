'use client';

import {
	ArchiveIcon,
	ArrowCounterClockwiseIcon,
	ClockCounterClockwiseIcon,
	FileMagnifyingGlassIcon,
	PlayIcon,
	StopIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { TwoLines } from '@/components/ui/data-table';
import { Notice } from '@/components/ui/notice';
import { Path, type Step } from '@/components/ui/path';
import { RowIcon } from '@/components/ui/row-icon';
import { api, ApiError } from '@/lib/api';
import { isBackupBusy, type Restore } from '@/lib/app-queries';
import { restoreSteps, type StepState } from '@/lib/backups';
import { formatDuration } from '@/lib/dates';
import { useTexts } from '@/lib/texts';
import { Clock, useBackupError, useRefusals, useRestoreState } from './parts';

const ICONS: Record<ReturnType<typeof restoreSteps>[number]['name'], Icon> = {
	checking: FileMagnifyingGlassIcon,
	saving: ArchiveIcon,
	stopping: StopIcon,
	replacing: ClockCounterClockwiseIcon,
	starting: PlayIcon
};
const WAYS: Record<StepState, Step['way']> = {
	done: undefined,
	busy: 'busy',
	broken: 'broken',
	ahead: 'unreachable'
};

/** A restore of this backup that runs, waits, or has just ended. */
export function Restoring({ backup, restore }: { backup: string; restore: Restore }) {
	const { backups, actions } = useTexts();
	const text = backups.restoring;
	const errorOf = useBackupError();
	const refusals = useRefusals();
	const client = useQueryClient();
	const note = useNote();
	const [isBusy, setIsBusy] = useState(false);
	const [problem, setProblem] = useState<string>();
	const [icon] = useRestoreState()(restore);
	const { app, environment, status, outcome, snapshot_id, started_at, finished_at } = restore;

	const cancel = async () => {
		if (isBusy) return;
		setIsBusy(true);
		setProblem(undefined);
		try {
			await api('POST', `/backups/${backup}/restores/${restore.id}/cancel`);
			note(text.cancelled);
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			const words = error.code === 'offline' ? actions.offline : actions.failed;
			setProblem(refusals[error.code] ?? words);
		}
		await client.invalidateQueries({ queryKey: ['backups'] });
		void client.invalidateQueries({ queryKey: ['jobs'] });
		setIsBusy(false);
	};

	const why = errorOf(restore.error_code ?? '')[0];
	const says = {
		pending: text.waits,
		running: restore.step === 'putting_back' ? `${text.puttingBack}. ${text.leave}` : text.leave,
		succeeded:
			restore.not_running.length > 0 ? text.doneBut(restore.not_running.join(', ')) : text.done,
		failed:
			outcome === 'stopped'
				? text.stopped(why)
				: outcome === 'put_back'
					? text.putBack(why)
					: text.untouched(why)
	}[status];
	const title = { ...text, pending: text.waiting }[status];
	// The safety backup is one like any other, and has its own page.
	const back = snapshot_id && `/backups/${snapshot_id}/restore/`;

	return (
		<DetailSection
			icon={ClockCounterClockwiseIcon}
			title={title}
			end={
				status === 'pending' ? (
					<Button
						size="compact"
						isLoading={isBusy}
						loadingLabel={backups.cancelling}
						onClick={() => void cancel()}
					>
						{text.cancel}
					</Button>
				) : back && status === 'succeeded' ? (
					<ButtonLink
						size="compact"
						href={back}
						icon={<ArrowCounterClockwiseIcon size={16} aria-hidden="true" />}
					>
						{text.undo}
					</ButtonLink>
				) : (
					back &&
					outcome === 'stopped' && (
						<ButtonLink size="compact" variant="primary" href={back}>
							{text.safety}
						</ButtonLink>
					)
				)
			}
		>
			<div className="grid gap-7">
				<div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3.5">
					<RowIcon>{icon}</RowIcon>
					<TwoLines
						canWrap
						note={
							<span role="status" className="block max-w-[75ch]">
								{says}
							</span>
						}
					>
						<b className="font-semibold">{app.name}</b>, {backups.inEnvironment[environment]}
					</TwoLines>
					{started_at && (
						<b className="text-2xl leading-9 font-semibold whitespace-nowrap tabular-nums">
							{isBackupBusy(restore) ? (
								<Clock since={started_at} />
							) : (
								finished_at &&
								formatDuration((Date.parse(finished_at) - Date.parse(started_at)) / 1000)
							)}
						</b>
					)}
				</div>
				{problem && <Notice>{problem}</Notice>}
				<Path
					label={text.steps}
					steps={restoreSteps(restore).map(({ name, state }) => {
						const StepIcon = ICONS[name];
						return {
							icon: <StepIcon size={20} weight="duotone" aria-hidden="true" />,
							title: text[name][0],
							note:
								text[name][1] ||
								(name === 'replacing'
									? restore.volumes.join(', ')
									: name === 'stopping'
										? app.name
										: undefined),
							way: WAYS[state]
						};
					})}
				/>
			</div>
		</DetailSection>
	);
}
