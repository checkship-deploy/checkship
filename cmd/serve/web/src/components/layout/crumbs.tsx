import Link from 'next/link';

/** Where this page is, in the header: the list it belongs to, and its own name. */
export const Crumbs = ({ href, list, here }: { href: string; list: string; here?: string }) =>
	here ? (
		<span className="flex min-w-0 items-center gap-2">
			<Link href={href} className="text-muted hover:text-foreground">
				{list}
			</Link>
			<span aria-hidden="true" className="text-muted">
				/
			</span>
			<span className="truncate">{here}</span>
		</span>
	) : (
		list
	);
