import {
	CheckCircleIcon,
	HourglassIcon,
	PauseCircleIcon,
	StopCircleIcon,
	WarningIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { EdgeMark } from '@/components/layout/page-header';
import { DateTime } from '@/components/ui/date-time';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { stoppedAgo, type ServiceState } from '@/lib/runtime-logs';
import { useTexts } from '@/lib/texts';
import type { Texts } from '@/lib/texts/en';

type ContainersProps = {
	services: ServiceState[];
	/** The ones Docker stopped because the server had no memory left for them. */
	outOfMemory: string[];
	chosen: string;
	onChoose: (service: string) => void;
};

/** How each container is. Choosing one shows only its lines. */
export function Containers({ services, outOfMemory, chosen, onChoose }: ContainersProps) {
	const { apps, locale } = useTexts();
	const text = apps.logs;
	return (
		<div className="relative border-b border-line">
			<ul
				aria-label={text.containers}
				className="flex divide-x divide-line overflow-x-auto [scrollbar-width:none]"
			>
				{services.map((service) => {
					const { service: name, container, restart_count, started_at } = service;
					const [icon, words] = look(service, text);
					const details: ReactNode[] = [
						words,
						outOfMemory.includes(container) && text.outOfMemory,
						restart_count > 0 && text.restarts(restart_count),
						service.state === 'running'
							? started_at && (
									<>
										{text.started} <DateTime value={started_at} />
									</>
								)
							: stoppedAgo(service.status, locale)
					].filter(Boolean);
					return (
						<li key={container} className="flex-[1_0_13rem]">
							<button
								type="button"
								aria-pressed={chosen === name}
								onClick={() => onChoose(chosen === name ? '' : name)}
								className="group flex h-full min-h-14 w-full items-center gap-3 px-5 py-2 text-left -outline-offset-2 transition-colors hover:bg-subtle aria-pressed:bg-subtle [li:first-child>&]:pl-(--gutter)"
							>
								{icon}
								<span className="grid min-w-0">
									<span className="truncate font-medium group-aria-pressed:font-semibold">
										{name}
									</span>
									<span className="text-sm text-muted">
										{details.map((detail, index) => (
											<span key={index}>
												{index > 0 && ', '}
												{detail}
											</span>
										))}
									</span>
								</span>
							</button>
						</li>
					);
				})}
			</ul>
			<EdgeMark />
		</div>
	);
}

/** The icon and the words of a state, in the terms Docker uses. */
function look(
	{ state, health, exit_code }: ServiceState,
	text: Texts['apps']['logs']
): [ReactNode, string] {
	const { states } = text;
	const props = { size: 16, 'aria-hidden': true } as const;
	switch (state) {
		case 'running':
			if (health === 'unhealthy') {
				return [
					<WarningIcon key="" {...props} className="shrink-0 text-warning" />,
					states.unhealthy
				];
			}
			if (health === 'starting') return [<DotMatrixLoader key="" />, states.starting];
			return [
				<CheckCircleIcon key="" {...props} className="shrink-0 text-success" />,
				health === 'healthy' ? states.healthy : states.running
			];
		case 'restarting':
			return [
				<WarningIcon key="" {...props} className="shrink-0 text-warning" />,
				states.restarting
			];
		case 'exited':
			return [
				exit_code === 0 ? (
					<StopCircleIcon key="" {...props} className="shrink-0 text-muted" />
				) : (
					<XCircleIcon key="" {...props} className="shrink-0 text-danger" />
				),
				exit_code === null ? states.exited : text.exitedWith(exit_code)
			];
		case 'paused':
			return [<PauseCircleIcon key="" {...props} className="shrink-0 text-muted" />, states.paused];
		case 'created':
			return [<HourglassIcon key="" {...props} className="shrink-0 text-muted" />, states.created];
		case 'removing':
			return [<DotMatrixLoader key="" />, states.removing];
		default:
			return [<XCircleIcon key="" {...props} className="shrink-0 text-danger" />, states.dead];
	}
}
