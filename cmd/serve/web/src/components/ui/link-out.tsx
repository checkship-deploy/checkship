import { ArrowSquareOutIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { useTexts } from '@/lib/texts';

/** To another site, in a new tab. */
export function LinkOut({ href, children }: { href: string; children: ReactNode }) {
	const { newTab } = useTexts().common;
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener"
			className="inline-flex min-h-11 items-center gap-1.5 text-muted underline underline-offset-4 hover:text-foreground"
		>
			{children}
			<ArrowSquareOutIcon size={14} aria-hidden="true" />
			<span className="sr-only">{newTab}</span>
		</a>
	);
}
