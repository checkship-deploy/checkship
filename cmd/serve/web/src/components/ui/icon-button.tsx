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

type OldIconLinkProps = Pick<IconButtonProps, 'label' | 'tooltip' | 'icon'> & { href: string };

/** To a page that is still in ../front, which needs a full page load. */
export const OldIconLink = ({ label, tooltip = label, icon, href }: OldIconLinkProps) => (
	<Tooltip label={tooltip}>
		<a href={href} aria-label={label} className={STYLE}>
			{icon}
		</a>
	</Tooltip>
);
