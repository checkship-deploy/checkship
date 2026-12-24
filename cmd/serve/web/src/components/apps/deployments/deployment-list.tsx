'use client';

import { ListBulletsIcon } from '@phosphor-icons/react/ssr';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { deploymentPath, useCurrentApp } from '@/components/apps/current-app';
import { OutcomeIcon } from '@/components/apps/outcome';
import { SourceName } from '@/components/apps/source';
import { AddLink, AllRow, ListLoader, ListRow, Panes } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select-field';
import {
	useDeploymentCount,
	useDeployments,
	useEnvironment,
	type DeploymentFilters
} from '@/lib/app-queries';
import { failureOf } from '@/lib/deployment-logs';
import { ENVIRONMENTS, deploymentOutcome, type Deployment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { groupByDay } from '@/lib/timeline';
import { useSettled } from '@/lib/use-settled';

const NO_FILTERS: DeploymentFilters = { environment: '', status: '', search: '' };

/** Every deployment of the application, and beside them the one that was chosen. */
export function DeploymentPanes({ children }: { children: ReactNode }) {
	const { apps, common, locale } = useTexts();
	const text = apps.deployments;
	const { app } = useCurrentApp();
	const page = `/apps/${app.id}/deployments/`;
	const isDeep = usePathname() !== page;
	const { data: all } = useDeploymentCount(app.id);
	const [filters, setFilters] = useState(NO_FILTERS);
	const search = useSettled(filters.search.trim());
	const isFiltered = Object.values(filters).some(Boolean);
	const { data, isError, hasNextPage, fetchNextPage, isFetchingNextPage } = useDeployments(app.id, {
		...filters,
		search
	});
	const live = [
		useEnvironment(app, 'production').live?.deployment_number,
		useEnvironment(app, 'staging').live?.deployment_number
	];

	// Nothing to choose from yet: the page has the whole width.
	if (all === 0 && !isDeep) return children;

	const row = (deployment: Deployment) => {
		const { deployment_number: number, environment, state, source, requested_at } = deployment;
		const outcome = deploymentOutcome(state);
		return (
			<ListRow
				key={number}
				href={deploymentPath(deployment)}
				icon={<OutcomeIcon outcome={outcome} />}
				title={
					<>
						#{number} {common.environments[environment]}
						{live.includes(number) && (
							<span className="ml-2 text-sm font-normal text-success">{text.live}</span>
						)}
					</>
				}
				note={
					<>
						<span className="sr-only">{apps.states[outcome]}, </span>
						{outcome === 'failed' ? (
							apps.deployment.failures[failureOf(state.error_code)][0]
						) : (
							<SourceName source={source} />
						)}
					</>
				}
				end={
					<span className="shrink-0 text-sm text-muted tabular-nums">
						{new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(requested_at))}
					</span>
				}
			/>
		);
	};

	return (
		<Panes
			title={text.title}
			action={<AddLink href={`${page}new/`} label={text.add} />}
			isDeep={isDeep}
			back={{ href: page, label: text.all }}
			search={
				<div className="grid gap-3 border-b border-line px-(--gutter) py-4">
					<SearchField
						label={text.search}
						placeholder={text.searchHint}
						value={filters.search}
						onChange={(search) => setFilters({ ...filters, search })}
					/>
					<div className="grid grid-cols-2 gap-3">
						<Select
							id="deployments-environment"
							label={text.environment}
							options={[
								['', text.both],
								...ENVIRONMENTS.map((name) => [name, common.environments[name]] as [string, string])
							]}
							value={filters.environment}
							onChange={(value) =>
								setFilters({ ...filters, environment: value as DeploymentFilters['environment'] })
							}
						/>
						<Select
							id="deployments-state"
							label={text.state}
							options={[
								['', text.states.any],
								['3', text.states.succeeded],
								['2', text.states.failed],
								['1', text.states.running],
								['0', text.states.waiting]
							]}
							value={filters.status}
							onChange={(status) => setFilters({ ...filters, status })}
						/>
					</div>
				</div>
			}
			list={
				!data ? (
					isError ? (
						<div className="px-(--gutter) py-4">
							<Notice>{text.failed}</Notice>
						</div>
					) : (
						<ListLoader label={text.loading} />
					)
				) : (
					<>
						<nav aria-label={text.title}>
							{!isFiltered && (
								<AllRow
									href={page}
									icon={<ListBulletsIcon size={20} aria-hidden="true" />}
									title={text.all}
									note={all !== undefined && text.count(all)}
								/>
							)}
							{groupByDay(data.deployments, ({ requested_at }) => requested_at, locale).map(
								({ key, label, items }) => (
									<section key={key} aria-label={label}>
										<h3 className="border-b border-line bg-subtle px-(--gutter) py-1.5 text-sm text-muted">
											{label}
										</h3>
										{items.map(row)}
									</section>
								)
							)}
						</nav>
						{data.deployments.length === 0 && isFiltered && (
							<div role="status" className="grid justify-items-start gap-3 px-(--gutter) py-5">
								<p>{text.noMatch}</p>
								<Button size="compact" onClick={() => setFilters(NO_FILTERS)}>
									{apps.clear}
								</Button>
							</div>
						)}
						{hasNextPage && (
							<div className="flex items-center justify-between gap-3 px-(--gutter) py-4">
								<Button
									size="compact"
									isLoading={isFetchingNextPage}
									loadingLabel={text.loadingMore}
									onClick={() => void fetchNextPage()}
								>
									{text.more}
								</Button>
								<span className="text-sm text-muted">
									{text.shown(data.deployments.length, data.total)}
								</span>
							</div>
						)}
					</>
				)
			}
		>
			{children}
		</Panes>
	);
}
