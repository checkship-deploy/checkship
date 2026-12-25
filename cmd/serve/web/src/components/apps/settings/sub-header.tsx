import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import { EdgeMark } from '@/components/layout/page-header';
import { useTexts } from '@/lib/texts';

/** Above a part of the settings that has a page of its own. */
export function SubHeader({ title, children }: { title: string; children: ReactNode }) {
	const { tabs } = useTexts().apps.page;
	const { app } = useCurrentApp();
	return (
		<header className="relative border-b border-line px-(--gutter) pt-3 pb-(--header-space)">
			<Link
				href={`/apps/${app.id}/edit/`}
				className="inline-flex min-h-11 items-center gap-2 text-muted hover:text-foreground"
			>
				<ArrowLeftIcon size={16} aria-hidden="true" />
				{tabs.edit}
			</Link>
			<h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
			<p className="mt-1.5 max-w-[75ch] text-muted">{children}</p>
			<EdgeMark />
		</header>
	);
}
