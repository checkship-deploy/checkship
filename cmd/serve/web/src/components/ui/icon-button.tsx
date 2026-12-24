import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Tooltip } from './tooltip';

type IconButtonProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
	label: string;
	/** Shorter than the label, when what it acts on is right next to it. */
	tooltip?: string;
	icon: ReactNode;
};

const STYLE =
	'grid size-9 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-selected hover:text-foreground pointer-coarse:size-11';

export function IconButton({ label, tooltip = label, icon, className, ...props }: IconButtonProps) {
	return (
		<Tooltip label={tooltip}>
			<button type="button" {...props} aria-label={label} className={cn(STYLE, className)}>
				{icon}
			</button>
		</Tooltip>
	);
}

type IconLinkProps = Pick<IconButtonProps, 'label' | 'tooltip' | 'icon'> & { href: string };

export const IconLink = ({ label, tooltip = label, icon, href }: IconLinkProps) => (
	<Tooltip label={tooltip}>
		<Link href={href} aria-label={label} className={STYLE}>
			{icon}
		</Link>
	</Tooltip>
);
