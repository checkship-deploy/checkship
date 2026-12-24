import type { ReactNode } from 'react';
import { GridFrame } from '@/components/layout/grid-frame';
import { scenes, type SceneName } from './scenes';

type EmptyStateProps = {
	scene: SceneName;
	title: string;
	description: ReactNode;
	action?: ReactNode;
	className?: string;
	/** The page already has its title above. */
	isNested?: boolean;
};

/** A whole page that has nothing to show, with the reason and at most one action. */
export function EmptyState({
	scene,
	title,
	description,
	action,
	className = 'flex-1',
	isNested = false
}: EmptyStateProps) {
	const Heading = isNested ? 'h2' : 'h1';
	return (
		<GridFrame
			className={className}
			above={<div className="max-w-[21rem]">{scenes[scene]}</div>}
			below={action}
		>
			<Heading className="text-xl font-semibold tracking-tight">{title}</Heading>
			<div className="mt-2 text-muted">{description}</div>
		</GridFrame>
	);
}
