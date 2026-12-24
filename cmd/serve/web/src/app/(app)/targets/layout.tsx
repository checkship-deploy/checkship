'use client';

import { PlusIcon } from '@phosphor-icons/react/ssr';
import { useParams, usePathname } from 'next/navigation';
import { useState } from 'react';
import { Crumbs } from '@/components/layout/crumbs';
import { DetailLoader } from '@/components/layout/detail';
import { Left } from '@/components/layout/left';
import { AddLink, ListLoader, Panes } from '@/components/layout/panes';
import { AppShell } from '@/components/shell/app-shell';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed, Missing } from '@/components/states/problems';
import { TargetList } from '@/components/targets/target-list';
import { ButtonLink } from '@/components/ui/button-link';
import { LinkOut } from '@/components/ui/link-out';
import { SearchField } from '@/components/ui/search-field';
import { DOCS } from '@/lib/links';
import { useTexts } from '@/lib/texts';
import { useTargets, type Target } from '@/lib/queries';
import { targetState } from '@/lib/targets';

const NEW = '/targets/new/';

/** The list of targets stays, with its search, while the page beside it changes. */
export default function TargetsLayout({ children }: LayoutProps<'/targets'>) {
	const { targets: text, common } = useTexts();
	const { id } = useParams<{ id?: string }>();
	const isNew = usePathname() === NEW;
	const { data: targets, isError, isFetching, refetch } = useTargets();
	const [query, setQuery] = useState('');

	// The target of this page as it was last seen, to tell a deleted one from a wrong address.
	const target = targets?.find((one) => one.id === id);
	const [seen, setSeen] = useState<Target>();
	if (target && target !== seen) setSeen(target);
	const isDeleted =
		Boolean(targets) && !target && seen?.id === id && seen && targetState(seen) === 'deleting';

	const here = isNew ? text.add : id && (target?.name ?? (isDeleted ? seen?.name : undefined));
	const isMissing = Boolean(id && targets && !target && !isDeleted);

	const content = () => {
		if (!targets && isError) {
			return (
				<LoadFailed
					title={text.failed}
					reason={text.failedReason}
					isRetrying={isFetching}
					onRetry={refetch}
				/>
			);
		}
		if (isMissing) return <Missing title={text.notFound} href="/targets/" back={text.all} />;
		if (targets?.length === 0 && !isNew && !isDeleted) {
			return (
				<EmptyState
					scene="server"
					title={text.empty}
					description={text.emptyReason}
					action={
						<div className="flex flex-wrap items-center gap-x-6 gap-y-3">
							<ButtonLink
								href={NEW}
								variant="primary"
								icon={<PlusIcon size={16} aria-hidden="true" />}
							>
								{text.newTarget}
							</ButtonLink>
							<LinkOut href={`${DOCS}/reference/providers/docker.html`}>{text.needs}</LinkOut>
						</div>
					}
				/>
			);
		}
		return (
			<Panes
				title={text.title}
				isDeep={Boolean(id) || isNew}
				action={<AddLink href={NEW} label={text.add} />}
				search={
					<div className="shrink-0 border-b border-line p-3">
						<SearchField
							label={text.search}
							placeholder={text.searchHint}
							value={query}
							onChange={setQuery}
						/>
					</div>
				}
				list={
					targets ? (
						<TargetList targets={targets} query={query} onClear={() => setQuery('')} />
					) : (
						<ListLoader label={text.loading} />
					)
				}
			>
				{isDeleted ? (
					<Left note={text.remove.done(seen?.name ?? '')} href="/targets/" />
				) : targets ? (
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
				<Crumbs href="/targets/" list={text.title} here={isMissing ? common.notFound : here} />
			}
		>
			<title>{`checkship - ${here || text.title}`}</title>
			{content()}
		</AppShell>
	);
}
