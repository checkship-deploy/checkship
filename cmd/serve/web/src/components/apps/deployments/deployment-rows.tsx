import Link from 'next/link';
import { deploymentPath } from '@/components/apps/current-app';
import { Outcome } from '@/components/apps/outcome';
import { SourceName } from '@/components/apps/source';
import { tookOf } from '@/components/deployments/last-bars';
import { TwoLines } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { formatDuration } from '@/lib/dates';
import { deploymentOutcome, type Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** A few deployments, one below the other. */
export function DeploymentRows({ deployments }: { deployments: Deployment[] }) {
	const { common } = useTexts();
	return (
		<ul className="-my-2 grid">
			{deployments.map((deployment) => {
				const { deployment_number: number, environment, source, state } = deployment;
				const took = tookOf(deployment);
				return (
					<li
						key={number}
						className="grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 border-line py-2 not-first:border-t @min-[40rem]:grid-cols-[minmax(0,1fr)_9rem_5.5rem_8rem]"
					>
						<TwoLines note={<SourceName source={source} />}>
							<Link
								href={deploymentPath(deployment)}
								className="font-medium underline-offset-4 hover:underline"
							>
								#{number}
							</Link>{' '}
							<span className="text-muted">{common.environments[environment]}</span>
						</TwoLines>
						<Outcome outcome={deploymentOutcome(state)} />
						<span className="text-sm text-muted tabular-nums @max-[40rem]:hidden">
							{took > 0 && formatDuration(took)}
						</span>
						<span className="text-right text-sm text-muted @max-[40rem]:col-span-2 @max-[40rem]:text-left">
							<DateTime value={deployment.requested_at} />
						</span>
					</li>
				);
			})}
		</ul>
	);
}
