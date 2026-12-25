import Link from 'next/link';
import { Fragment } from 'react';
import { cn } from '@/lib/cn';

type CrumbsProps = {
	href: string;
	list: string;
	/** Between the list and this page. */
	between?: { href: string; name: string }[];
	here?: string;
};

/** Where this page is, in the header: the list it belongs to, and its own name. */
export const Crumbs = ({ href, list, between = [], here }: CrumbsProps) =>
	here ? (
		<span className="flex min-w-0 items-center gap-2">
			{[{ href, name: list }, ...between].map(({ href, name }, index, all) => {
				// Phones have room for one step back.
				const hidden = index < all.length - 1 && 'max-md:hidden';
				return (
					<Fragment key={href}>
						<Link href={href} className={cn('truncate text-muted hover:text-foreground', hidden)}>
							{name}
						</Link>
						<span aria-hidden="true" className={cn('text-muted', hidden)}>
							/
						</span>
					</Fragment>
				);
			})}
			<span className="truncate">{here}</span>
		</span>
	) : (
		list
	);
