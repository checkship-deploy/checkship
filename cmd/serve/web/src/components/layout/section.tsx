import type { Icon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { EdgeMark } from './page-header';

type SectionProps = {
	id: string;
	icon?: Icon;
	title: ReactNode;
	description?: ReactNode;
	/** Under the title, on wide screens in the same column. */
	aside?: ReactNode;
	isHidden?: boolean;
	children: ReactNode;
};

/** One part of a page: its title on the left, its content on the right. The title stays in view. */
export function Section({
	id,
	icon: Icon,
	title,
	description,
	aside,
	isHidden,
	children
}: SectionProps) {
	return (
		<section
			id={id}
			aria-labelledby={`${id}-title`}
			hidden={isHidden}
			className="relative scroll-mt-14 border-b border-line px-(--gutter) py-(--section-space)"
		>
			<div className="grid items-start gap-x-12 gap-y-5 lg:grid-cols-[16rem_minmax(0,44rem)]">
				<div className="lg:sticky lg:top-19">
					<h2
						id={`${id}-title`}
						tabIndex={-1}
						className="flex items-center gap-2.5 text-lg font-semibold outline-none"
					>
						{Icon && (
							<Icon size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-muted" />
						)}
						<span className="min-w-0">{title}</span>
					</h2>
					{description && <div className="mt-1 text-muted">{description}</div>}
					{aside}
				</div>
				<div className="min-w-0">{children}</div>
			</div>
			<EdgeMark />
		</section>
	);
}
