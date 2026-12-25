'use client';

import { useParams, usePathname } from 'next/navigation';
import { Crumbs } from '@/components/layout/crumbs';
import { Noted } from '@/components/layout/panes';
import { AppShell } from '@/components/shell/app-shell';
import { useApps } from '@/lib/queries';
import { templateById } from '@/lib/templates/catalog';
import { useTexts } from '@/lib/texts';

type Params = { id?: string; number?: string; template?: string };
type Place = { between?: { href: string; name: string }[]; here?: string };

export default function AppsLayout({ children }: LayoutProps<'/apps'>) {
	const text = useTexts().apps;
	const { between, here } = usePlace();
	return (
		<AppShell crumb={<Crumbs href="/apps/" list={text.title} between={between} here={here} />}>
			<title>
				{`checkship - ${here ? [here, ...(between ?? []).map(({ name }) => name).toReversed()].join(', ') : text.title}`}
			</title>
			<Noted>{children}</Noted>
		</AppShell>
	);
}

/** The names of the pages from the list to this one. */
function usePlace(): Place {
	const { apps: text, common } = useTexts();
	const { id, number, template } = useParams<Params>();
	const { data: apps } = useApps();
	const [, , section, ...rest] = usePathname().split('/').filter(Boolean);
	const path = usePathname();

	if (path === '/apps/new/') return { here: text.create.crumb };
	if (path.startsWith('/apps/templates/')) {
		const title = text.templates.title;
		return template
			? {
					between: [{ href: '/apps/templates/', name: title }],
					here: templateById(template)?.name
				}
			: { here: title };
	}
	if (!id) return {};

	const app = apps?.find((one) => one.id === id);
	const name = app?.name ?? (apps ? common.notFound : '…');
	if (!section || !app) return { here: name };

	const page = { href: `/apps/${id}/`, name };
	const tab = text.page.tabs[section as keyof typeof text.page.tabs];
	const deeper = placeIn(section, rest, number ? `#${number}` : undefined, text.crumbs);
	return deeper
		? { between: [page, { href: `${page.href}${section}/`, name: tab }], here: deeper }
		: { between: [page], here: tab };
}

type Names = Record<
	'new' | 'variables' | 'domains' | 'newBackup' | 'upload' | 'backup' | 'restore',
	string
>;

function placeIn(
	section: string,
	[first, second]: string[],
	number: string | undefined,
	names: Names
) {
	if (!first) return undefined;
	if (section === 'deployments') return number ?? names.new;
	if (section === 'edit') return first === 'domains' ? names.domains : names.variables;
	if (first === 'new') return names.newBackup;
	if (first === 'upload') return names.upload;
	return second ? names.restore : names.backup;
}
