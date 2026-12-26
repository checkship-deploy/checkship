import {
	CheckCircleIcon,
	HourglassIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import type { DomainStatus } from '@/lib/app-queries';
import { formatDay, formatDuration } from '@/lib/dates';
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

/** What to do about a state, or what more there is to know. */
export function useDomainHint() {
	const { apps, locale } = useTexts();
	const text = apps.domainsPage;
	return ({ key }: State, status: DomainStatus | undefined, here: string[]) => {
		if (key === 'points_here') return status?.service ? undefined : text.hints.points_here;
		if (key === 'certificate_ok' || key === 'certificate_expiring') {
			const until = status?.expires_at && formatDay(status.expires_at, locale);
			if (!until) return key === 'certificate_ok' ? undefined : text.hints[key];
			return key === 'certificate_ok'
				? text.certificate(status.issuer ?? '', until)
				: text.expiring(until);
		}
		if (key === 'points_elsewhere' && status?.addresses.length && here.length) {
			return text.elsewhere(status.addresses.join(', '), here.join(', '));
		}
		if (key === 'points_partly' && here.length) {
			const others = status?.addresses.filter((one) => !here.includes(one)) ?? [];
			if (others.length) return text.partly(others.join(', '));
		}
		if (key === 'caa_blocks' && status?.caa_methods?.length) {
			return text.caaMethods(status.caa_methods.join(', '));
		}
		if (key === 'caa_blocks' && status?.caa_issuers?.length) {
			return text.caaAllows(status.caa_issuers.join(', '));
		}
		return text.hints[key];
	};
}

/** DNS was changed a moment ago, and not everyone knows. */
export function Propagating({ seconds }: { seconds: number }) {
	const text = useTexts().apps.domainsPage;
	return <>{text.propagating(formatDuration(Math.ceil(seconds / 60) * 60, true))}</>;
}
