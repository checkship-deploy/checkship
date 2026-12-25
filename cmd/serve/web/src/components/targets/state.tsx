import { CheckCircleIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import type { Target } from '@/lib/queries';
import { targetState } from '@/lib/targets';
import { useTexts } from '@/lib/texts';

/** Color isn't enough: put the name of the state next to it. */
export function TargetStateIcon({ target }: { target: Target }) {
	const state = targetState(target);
	if (state === 'ready') {
		return <CheckCircleIcon size={16} aria-hidden="true" className="shrink-0 text-success" />;
	}
	if (state === 'failed') {
		return <XCircleIcon size={16} aria-hidden="true" className="shrink-0 text-danger" />;
	}
	return <DotMatrixLoader />;
}

export function TargetState({ target }: { target: Target }) {
	const { states } = useTexts().targets;
	return (
		<span className="flex items-center gap-2 text-foreground">
			<TargetStateIcon target={target} />
			{states[targetState(target)]}
		</span>
	);
}
