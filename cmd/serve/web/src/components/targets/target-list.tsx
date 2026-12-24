'use client';

import { DesktopIcon, HardDrivesIcon, StackIcon } from '@phosphor-icons/react/ssr';
import { AllRow, ListRow } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { useApps, type Target } from '@/lib/queries';
import { connection, targetState, usesOf } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { TargetStateIcon } from './state';

type TargetListProps = { targets: Target[]; query: string; onClear: () => void };

export function TargetList({ targets, query, onClear }: TargetListProps) {
	const { targets: text, common } = useTexts();
	const { data: apps = [] } = useApps();
	const wanted = query.trim().toLowerCase();
	const found = targets.filter(({ name, url, provider }) =>
		[name, url, provider.data.host].join(' ').toLowerCase().includes(wanted)
	);
	const environments = targets
		.flatMap(({ id }) => usesOf(apps, id))
		.reduce((sum, use) => sum + use.environments.length, 0);

	return (
		<nav aria-label={text.title}>
			{!wanted && (
				<AllRow
					href="/targets/"
					icon={<StackIcon size={20} aria-hidden="true" />}
					title={text.all}
					note={common.environmentCount(environments)}
				/>
			)}
			{found.map((target) => {
				const state = targetState(target);
				const place = connection(target);
				const Icon = place ? HardDrivesIcon : DesktopIcon;
				return (
					<ListRow
						key={target.id}
						href={`/targets/${target.id}/`}
						icon={<Icon size={20} weight="duotone" aria-hidden="true" />}
						title={target.name}
						note={
							state !== 'ready'
								? text.states[state]
								: place
									? `${place.user}@${place.host}`
									: text.thisMachine
						}
						end={
							state === 'ready' ? (
								<span className="sr-only">{text.states.ready}</span>
							) : (
								<TargetStateIcon target={target} />
							)
						}
					/>
				);
			})}
			{found.length === 0 && (
				<div className="grid justify-items-start gap-3 p-(--gutter)">
					<p role="status">{text.noMatch(query.trim())}</p>
					<Button size="compact" onClick={onClear}>
						{text.clearSearch}
					</Button>
				</div>
			)}
		</nav>
	);
}
