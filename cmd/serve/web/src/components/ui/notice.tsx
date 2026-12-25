import { ClockCountdownIcon, WarningIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { useTexts } from '@/lib/texts';

const KINDS = {
	danger: [XCircleIcon, 'text-danger'],
	warning: [WarningIcon, 'text-warning'],
	wait: [ClockCountdownIcon, 'text-warning']
} as const;

type NoticeProps = { kind?: keyof typeof KINDS; children: ReactNode };

/** One line that explains a problem without hiding the content under it. Only the icon has a color. */
export function Notice({ kind = 'danger', children }: NoticeProps) {
	const [Icon, color] = KINDS[kind];
	return (
		<p role="alert" className="flex gap-2.5">
			<Icon size={16} aria-hidden="true" className={`mt-0.5 shrink-0 ${color}`} />
			<span>{children}</span>
		</p>
	);
}

/** After too many wrong passwords. Read out once, not at every second. */
export function WaitNotice({ seconds }: { seconds: number }) {
	const [before, after] = useTexts().signedOut.wait;
	return (
		<Notice kind="wait">
			{before}
			<span aria-live="off" className="tabular-nums">
				{seconds}
			</span>
			{after}
		</Notice>
	);
}
