'use client';

import {
	ArchiveIcon,
	GearSixIcon,
	HardDrivesIcon,
	ListChecksIcon,
	ShippingContainerIcon,
	SquaresFourIcon,
	StackIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { StatusIcon } from '@/components/ui/status';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import {
	deploymentOutcome,
	useApps,
	useFailingTargets,
	useQueuedJobs,
	useRecentApps
} from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** The other pages are still in ../front, so they need a full page load. */
const MOVED = ['/', '/apps/', '/targets/', '/registries/', '/jobs/', '/settings/'];

export const NAV_ITEM =
	'relative flex h-11 shrink-0 items-center gap-3 rounded-md px-3 text-muted transition-colors hover:bg-subtle hover:text-foreground';

type NavigationProps = {
	id?: string;
	/** Only icons, with the names in tooltips. */
	isCollapsed?: boolean;
	className?: string;
};

export function Navigation({ id, isCollapsed = false, className }: NavigationProps) {
	const text = useTexts().shell;
	const path = usePathname();
	const { data: failingTargets = 0 } = useFailingTargets();
	const { data: queuedJobs = 0 } = useQueuedJobs();
	const { data: apps = [] } = useApps();
	const recent = useRecentApps(apps);

	const links: [string, Icon, string, ReactNode?][] = [
		['/', SquaresFourIcon, text.overview],
		['/apps/', ShippingContainerIcon, text.apps],
		[
			'/targets/',
			HardDrivesIcon,
			text.targets,
			failingTargets > 0 && (
				<>
					<WarningIcon size={isCollapsed ? 12 : 16} aria-hidden="true" className="text-danger" />
					<span className="sr-only">{text.failingTargets(failingTargets)}</span>
				</>
			)
		],
		['/registries/', StackIcon, text.registries],
		['/backups/', ArchiveIcon, text.backups],
		[
			'/jobs/',
			ListChecksIcon,
			text.jobs,
			queuedJobs > 0 && (
				<>
					{queuedJobs}
					<span className="sr-only"> {text.queuedJobs}</span>
				</>
			)
		],
		['/settings/', GearSixIcon, text.settings]
	];

	return (
		<nav id={id} aria-label={text.main} className={cn('grid gap-1 px-2.5 py-3', className)}>
			{links.map(([href, NavIcon, label, end]) => {
				const isCurrent = href === '/' ? path === '/' : path.startsWith(href);
				const Tag = MOVED.includes(href) ? Link : 'a';
				return (
					<Tooltip key={href} label={label} side="right" isEnabled={isCollapsed}>
						<Tag
							href={href}
							aria-current={isCurrent ? 'page' : undefined}
							className={cn(NAV_ITEM, isCurrent && 'bg-current-page text-foreground')}
						>
							<NavIcon
								size={20}
								weight={isCurrent ? 'fill' : 'duotone'}
								aria-hidden="true"
								className="shrink-0"
							/>
							<span className={cn('truncate', isCollapsed && 'sr-only')}>{label}</span>
							{end && (
								<span
									className={cn(
										'text-foreground tabular-nums',
										isCollapsed ? 'absolute top-0.5 right-1 text-xs' : 'ml-auto text-sm'
									)}
								>
									{end}
								</span>
							)}
						</Tag>
					</Tooltip>
				);
			})}
			{recent.length > 0 && !isCollapsed && (
				<div className="grid gap-1">
					<h2 className="px-3 pt-4 pb-1 text-sm text-muted">{text.recent}</h2>
					{recent.map((app) => {
						const outcome = deploymentOutcome(app.latest_deployments.production?.state);
						return (
							<Link
								key={app.id}
								href={`/apps/${app.id}/`}
								className={cn(NAV_ITEM, 'h-9 pointer-coarse:h-11')}
							>
								<StatusIcon outcome={outcome} />
								<span className="truncate">{app.name}</span>
								<span className="sr-only">{text.outcomes[outcome]}</span>
							</Link>
						);
					})}
				</div>
			)}
		</nav>
	);
}
