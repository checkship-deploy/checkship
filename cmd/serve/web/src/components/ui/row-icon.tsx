import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** The icon in front of a row. It stands on its own: nothing is drawn around it. */
export const RowIcon = ({ children, className }: { children?: ReactNode; className?: string }) => (
	<span className={cn('grid size-7 shrink-0 place-items-center [&>svg]:size-6', className)}>
		{children}
	</span>
);

/** Where the icon will be, while the row loads. */
export const RowIconGhost = () => (
	<RowIcon>
		<i className="size-5 rounded-md bg-selected" />
	</RowIcon>
);
