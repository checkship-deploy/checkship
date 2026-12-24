import {
	CheckCircleIcon,
	HourglassIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { Rich } from '@/components/ui/rich';
import type { Backup, Restore, SkippedMount } from '@/lib/app-queries';
import { useTexts } from '@/lib/texts';

const ICONS = {
	good: <CheckCircleIcon size={16} aria-hidden="true" className="shrink-0 text-success" />,
	warning: <WarningIcon size={16} aria-hidden="true" className="shrink-0 text-warning" />,
	bad: <XCircleIcon size={16} aria-hidden="true" className="shrink-0 text-danger" />,
	waiting: <HourglassIcon size={16} aria-hidden="true" className="shrink-0 text-muted" />,
	busy: <DotMatrixLoader />
};

const State = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
	<span className="inline-flex items-center gap-2">
		{icon}
		{children}
	</span>
);

/** The icon of a backup and its words. */
export function useBackupState() {
	const { states } = useTexts().apps.backups;
	return ({ status, store_error, local }: Backup): [ReactNode, string] => {
		if (status === 'pending') return [ICONS.waiting, states.waiting];
		if (status === 'running') return [ICONS.busy, states.copying];
		if (status === 'failed') return [ICONS.bad, states.failed];
		if (store_error) return [ICONS.warning, states.onlyHere];
		return [ICONS.good, local ? states.saved : states.onlyStored];
	};
}

export function BackupState({ backup }: { backup: Backup }) {
	const [icon, words] = useBackupState()(backup);
	return <State icon={icon}>{words}</State>;
}

export function RestoreState({ status }: { status: Restore['status'] }) {
	const { restoreStates } = useTexts().apps.backups;
	const icon = {
		pending: ICONS.waiting,
		running: ICONS.busy,
		succeeded: ICONS.good,
		failed: ICONS.bad
	}[status];
	return <State icon={icon}>{restoreStates[status]}</State>;
}

/** What a code of the server means. */
export function useBackupError() {
	const { errors, otherError } = useTexts().apps.backups;
	return (code: string) => errors[code] ?? otherError(code);
}

/** What backups don't hold, and what to do to have it in them. */
export function LeftOut({ mounts }: { mounts: SkippedMount[] }) {
	const text = useTexts().apps.backups;
	return mounts.map(({ service, kind, source, target }) => (
		<p key={service + target} className="mt-4 flex max-w-[75ch] gap-2.5">
			<span className="mt-0.5">{ICONS.warning}</span>
			<span className="[overflow-wrap:anywhere]">
				<Rich>{text.notIn(source || target, service)}</Rich> {text.skipped[kind]}
			</span>
		</p>
	));
}
