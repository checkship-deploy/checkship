import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Tooltip } from './tooltip';

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
	label: string;
	/** Shorter than the label, when what it acts on is right next to it. */
	tooltip?: string;
	icon: ReactNode;
};

export function IconButton({ label, tooltip = label, icon, className, ...props }: IconButtonProps) {
	return (
		<Tooltip label={tooltip}>
			<button
				type="button"
				{...props}
				aria-label={label}
				className={cn(
					'grid size-9 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-selected hover:text-foreground pointer-coarse:size-11',
					className
				)}
			>
				{icon}
			</button>
		</Tooltip>
	);
}
