'use client';

import { useState } from 'react';
import { tookOf } from '@/components/deployments/last-bars';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/dates';
import { usualTime } from '@/lib/overview';
import { LAST } from '@/lib/overview-queries';
import { deploymentOutcome, type Deployment, type DeploymentOutcome } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useNow } from '@/lib/use-now';
import { useAge } from './parts';

// Shape and color both say it: failed ones are hollow, the ones that wait are dashed.
const BARS: Record<DeploymentOutcome, string> = {
	succeeded: 'bg-brand',
	failed: 'border-[1.5px] border-danger',
	running: 'live-stripes',
	waiting: 'border border-dashed border-control',
	cancelled: 'bg-control'
};

/** Even the shortest one can be seen, in percent. */
const LOWEST = 25;

const startOf = ({ state, requested_at }: Deployment) =>
	Date.parse(state.started_at ?? requested_at);

/**
 * How the last ones of an application went, the newest on the right: as high as they took long. One
 * that runs grows. Places without a deployment have a line at the bottom.
 */
export function LastStrip({ deployments }: { deployments: Deployment[] }) {
	const { deployments: text, apps } = useTexts();
	const age = useAge();
	const [pointed, setPointed] = useState<number>();
	const outcomes = deployments.map(({ state }) => deploymentOutcome(state));
	const now = useNow(outcomes.includes('running'));
	const lengths = deployments.map((one, index) =>
		outcomes[index] === 'running' ? Math.max(0, (now - startOf(one)) / 1000) : tookOf(one)
	);
	// One that runs has room to grow to its usual height.
	const longest = Math.max(
		1,
		...lengths,
		...deployments.map((one, index) =>
			outcomes[index] === 'running' ? (usualTime(deployments, one.environment) ?? 0) : 0
		)
	);
	const at = deployments.findIndex((one) => one.deployment_number === pointed);
	return (
		<span className="relative block" onPointerLeave={() => setPointed(undefined)}>
			<span
				role="img"
				aria-label={text.last(
					deployments.length,
					outcomes.filter((outcome) => outcome === 'failed').length
				)}
				className="flex h-8 items-end gap-0.5"
			>
				{Array.from({ length: LAST - deployments.length }, (_, index) => (
					<i key={-index} className="h-0.5 min-w-[3px] flex-1 bg-selected" />
				))}
				{deployments
					.map(({ deployment_number: number }, index) => (
						<span
							key={number}
							onPointerEnter={() => setPointed(number)}
							className="flex h-full min-w-[3px] flex-1 items-end"
						>
							<i
								className={cn(
									'bar-moves block w-full',
									BARS[outcomes[index]],
									number === pointed && 'outline-[1.5px] outline-offset-1 outline-foreground'
								)}
								style={{ height: `${Math.max(LOWEST, (lengths[index] / longest) * 100)}%` }}
							/>
						</span>
					))
					.toReversed()}
			</span>
			{at >= 0 && (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1.5 -translate-x-1/2 rounded-md bg-foreground px-2 py-1 text-sm whitespace-nowrap text-background"
				>
					{[
						`#${pointed} ${apps.states[outcomes[at]]}`,
						lengths[at] > 0 && formatDuration(lengths[at]),
						age(deployments[at].requested_at)
					]
						.filter(Boolean)
						.join(', ')}
				</span>
			)}
		</span>
	);
}
