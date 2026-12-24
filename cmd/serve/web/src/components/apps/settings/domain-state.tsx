import {
	CheckCircleIcon,
	HourglassIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import type { DomainStatus } from '@/lib/app-queries';
import type { ChipTone, DomainState as State } from '@/lib/hostname';
import { useTexts } from '@/lib/texts';

const ICONS: Record<ChipTone, [typeof WarningIcon, string]> = {
	success: [CheckCircleIcon, 'text-success'],
	warning: [WarningIcon, 'text-warning'],
	danger: [XCircleIcon, 'text-danger'],
	muted: [HourglassIcon, 'text-muted']
};

export function StateIcon({ tone }: { tone: ChipTone }) {
	const [Icon, color] = ICONS[tone];
	return <Icon size={16} aria-hidden="true" className={`shrink-0 ${color}`} />;
}

export function DomainState({ state }: { state: State }) {
	const { states } = useTexts().apps.domainsPage;
	return (
		<span className="flex items-center gap-2 whitespace-nowrap">
			<StateIcon tone={state.tone} />
			{states[state.key]}
		</span>
	);
}

/** What to do about a state. Nothing for the good ones. */
export function useDomainHint() {
	const text = useTexts().apps.domainsPage;
	return ({ key }: State, status: DomainStatus | undefined, here: string[]) => {
		if (key === 'points_here' || key === 'certificate_ok') return undefined;
		if (key === 'points_elsewhere' && status?.addresses.length && here.length) {
			return text.elsewhere(status.addresses.join(', '), here.join(', '));
		}
		if (key === 'caa_blocks' && status?.caa_issuers?.length) {
			return text.caaAllows(status.caa_issuers.join(', '));
		}
		return text.hints[key];
	};
}
