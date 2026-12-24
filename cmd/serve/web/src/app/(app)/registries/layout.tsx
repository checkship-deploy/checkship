'use client';

import { PlusIcon } from '@phosphor-icons/react/ssr';
import { useParams, usePathname } from 'next/navigation';
import { useState } from 'react';
import { Crumbs } from '@/components/layout/crumbs';
import { DetailLoader } from '@/components/layout/detail';
import { Left } from '@/components/layout/left';
import { AddLink, ListLoader, Panes } from '@/components/layout/panes';
import { RegistryList } from '@/components/registries/registry-list';
import { AppShell } from '@/components/shell/app-shell';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed, Missing } from '@/components/states/problems';
import { ButtonLink } from '@/components/ui/button-link';
import { useRegistries, type Registry } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

const NEW = '/registries/new/';

export default function RegistriesLayout({ children }: LayoutProps<'/registries'>) {
	const { registries: text, common } = useTexts();
	const { id } = useParams<{ id?: string }>();
	const isNew = usePathname() === NEW;
	const { data: registries, isError, isFetching, refetch } = useRegistries();

	// The registry of this page as it was last seen, to tell a deleted one from a wrong address.
	const registry = registries?.find((one) => one.id === id);
	const [seen, setSeen] = useState<Registry>();
	if (registry && registry !== seen) setSeen(registry);
	const deleted = registries && !registry && seen?.id === id ? seen : undefined;

	const here = isNew ? text.add : (registry ?? deleted)?.name;
	const isMissing = Boolean(id && registries && !registry && !deleted);

	const content = () => {
		if (!registries && isError) {
			return <LoadFailed title={text.failed} isRetrying={isFetching} onRetry={refetch} />;
		}
		if (isMissing) return <Missing title={text.notFound} href="/registries/" back={text.all} />;
		if (registries?.length === 0 && !isNew && !deleted) {
			return (
				<EmptyState
					scene="store"
					title={text.empty}
					description={text.emptyReason}
					action={
						<ButtonLink
							href={NEW}
							variant="primary"
							icon={<PlusIcon size={16} aria-hidden="true" />}
						>
							{text.newRegistry}
						</ButtonLink>
					}
				/>
			);
		}
		return (
			<Panes
				title={text.title}
				isDeep={Boolean(id) || isNew}
				action={<AddLink href={NEW} label={text.add} />}
				list={
					registries ? (
						<RegistryList registries={registries} />
					) : (
						<ListLoader label={text.loading} />
					)
				}
			>
				{deleted ? (
					<Left note={text.remove.done(deleted.name)} href="/registries/" />
				) : registries ? (
					children
				) : (
					<DetailLoader />
				)}
			</Panes>
		);
	};

	return (
		<AppShell
			crumb={
				<Crumbs href="/registries/" list={text.title} here={isMissing ? common.notFound : here} />
			}
		>
			<title>{`checkship - ${here || text.title}`}</title>
			{content()}
		</AppShell>
	);
}
