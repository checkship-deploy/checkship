'use client';

import { useParams, usePathname } from 'next/navigation';
import { useShortDate } from '@/components/backups/parts';
import { Crumbs } from '@/components/layout/crumbs';
import { Noted } from '@/components/layout/panes';
import { AppShell } from '@/components/shell/app-shell';
import { useAllBackups } from '@/lib/app-queries';
import { useTexts } from '@/lib/texts';
import { useLive } from '@/lib/use-live';

export default function BackupsLayout({ children }: LayoutProps<'/backups'>) {
	const { backups: text } = useTexts();
	const { between, here } = usePlace();
	useLive();
	return (
		<AppShell crumb={<Crumbs href="/backups/" list={text.title} between={between} here={here} />}>
			<title>{`checkship - ${here ? `${here}, ${text.title}` : text.title}`}</title>
			<Noted>{children}</Noted>
		</AppShell>
	);
}

type Place = { between?: { href: string; name: string }[]; here?: string };

/** The names of the pages from the first one to this one. */
function usePlace(): Place {
	const { backups: text, common } = useTexts();
	const { backup: id } = useParams<{ backup?: string }>();
	const date = useShortDate();
	const { data } = useAllBackups();
	const path = usePathname();

	const page = {
		'/backups/all/': text.tabs.all,
		'/backups/storage/': text.tabs.storage,
		'/backups/new/': text.make.title,
		'/backups/upload/': text.uploadPage.title
	}[path];
	if (page || !id) return { here: page };

	const all = { href: '/backups/all/', name: text.tabs.all };
	const backup = data?.find((one) => one.id === id);
	const name = backup
		? `${backup.app.name}, ${date(backup.requested_at)}`
		: data
			? common.notFound
			: '…';
	return backup && path.endsWith('/restore/')
		? { between: [all, { href: `/backups/${id}/`, name }], here: text.restore }
		: { between: [all], here: name };
}
