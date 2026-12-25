import type { ReactNode } from 'react';
import { Cross } from './cross';

type PageHeaderProps = { title: string; description?: ReactNode; action?: ReactNode };

/** The title of a page, over a line from the sidebar to the edge of the window. */
export function PageHeader({ title, description, action }: PageHeaderProps) {
	return (
		<header className="relative flex flex-wrap items-start justify-between gap-4 border-b border-line px-(--gutter) py-(--header-space)">
			<div>
				<h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
				{description && <p className="mt-1.5 text-muted">{description}</p>}
			</div>
			{action}
			<EdgeMark />
		</header>
	);
}

/** The + where a line of the page starts at the line of the sidebar. Phones have no sidebar. */
export const EdgeMark = () => <Cross className="-bottom-[7px] -left-[7px] max-md:hidden" />;
