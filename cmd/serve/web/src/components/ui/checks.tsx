import type { Icon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';

/** Short sentences with an icon each. */
export const Checks = ({ items }: { items: [Icon, ReactNode][] }) => (
	<ul className="grid">
		{items.map(([ItemIcon, content], index) => (
			<li key={index} className="flex min-h-10 items-center gap-3">
				<ItemIcon size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-muted" />
				<span className="min-w-0">{content}</span>
			</li>
		))}
	</ul>
);
