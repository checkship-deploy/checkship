import {
	CheckCircleIcon,
	CircleDashedIcon,
	ClockIcon,
	ProhibitIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import type { DeploymentOutcome } from '@/lib/queries';

const ICONS = {
	succeeded: [CheckCircleIcon, 'text-success'],
	failed: [XCircleIcon, 'text-danger'],
	running: [CircleDashedIcon, 'text-warning'],
	waiting: [ClockIcon, 'text-muted'],
	cancelled: [ProhibitIcon, 'text-muted']
} as const;

/** The state of a deployment. Always next to words, or with a hidden text: color isn't enough. */
export function StatusIcon({ outcome }: { outcome: DeploymentOutcome }) {
	const [Icon, color] = ICONS[outcome];
	return <Icon size={16} aria-hidden="true" className={`shrink-0 ${color}`} />;
}
