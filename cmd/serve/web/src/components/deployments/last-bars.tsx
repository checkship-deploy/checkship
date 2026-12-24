import { cn } from '@/lib/cn';
import { deploymentOutcome, type Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** Seconds, or 0 while it runs and when it never started. */
export const tookOf = ({ state }: Deployment) =>
	state.started_at && state.finished_at
		? (Date.parse(state.finished_at) - Date.parse(state.started_at)) / 1000
		: 0;

type LastBarsProps = {
	/** Newest first. */
	deployments: Deployment[];
	/** The one visitors get now has a line around it. */
	live?: number;
};

/** How long each of the last ones took, the newest on the right. Failed ones are hollow. */
export function LastBars({ deployments, live }: LastBarsProps) {
	const { deployments: text } = useTexts();
	const longest = Math.max(1, ...deployments.map(tookOf));
	const failed = deployments.filter(({ state }) => deploymentOutcome(state) === 'failed').length;
	return (
		<span
			role="img"
			aria-label={text.last(deployments.length, failed)}
			className="inline-flex h-7 items-end gap-0.5"
		>
			{deployments.toReversed().map((deployment) => {
				const { deployment_number: number, state } = deployment;
				const outcome = deploymentOutcome(state);
				return (
					<i
						key={number}
						className={cn(
							'w-1.5',
							outcome === 'failed'
								? 'border border-danger'
								: outcome === 'succeeded'
									? 'bg-brand'
									: 'bg-control',
							number === live && 'outline-2 outline-offset-1 outline-foreground'
						)}
						// Even the shortest one can be seen.
						style={{ height: `${Math.max(20, (tookOf(deployment) / longest) * 100)}%` }}
					/>
				);
			})}
		</span>
	);
}
