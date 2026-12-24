import type { ReactNode } from 'react';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { StatusIcon } from '@/components/ui/status';
import type { DeploymentOutcome } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

export const OutcomeIcon = ({ outcome }: { outcome: DeploymentOutcome }) =>
	outcome === 'running' ? (
		<span aria-busy="true" className="shrink-0">
			<DotMatrixLoader />
		</span>
	) : (
		<StatusIcon outcome={outcome} />
	);

/** The state of a deployment: always an icon and words. */
export function Outcome({
	outcome,
	children
}: {
	outcome: DeploymentOutcome;
	children?: ReactNode;
}) {
	const { states } = useTexts().apps;
	return (
		<span className="inline-flex min-w-0 items-center gap-2">
			<OutcomeIcon outcome={outcome} />
			<span className="truncate">{children ?? states[outcome]}</span>
		</span>
	);
}
