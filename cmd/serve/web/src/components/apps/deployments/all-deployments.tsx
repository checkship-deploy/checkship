'use client';

import { RocketLaunchIcon, SealCheckIcon } from '@phosphor-icons/react/ssr';
import { AppNumbers } from '@/components/apps/app-numbers';
import { useCurrentApp } from '@/components/apps/current-app';
import { DailyChart } from '@/components/deployments/daily-chart';
import { DetailHeader, DetailLoader, DetailSection } from '@/components/layout/detail';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed } from '@/components/states/problems';
import { ButtonLink } from '@/components/ui/button-link';
import { useDeploymentCount, useEnvironment } from '@/lib/app-queries';
import { useAppSummary } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { DeploymentRows } from './deployment-rows';

export function AllDeployments() {
	const { deployments: text, page } = useTexts().apps;
	const { app } = useCurrentApp();
	const { data: count, isError, isFetching, refetch } = useDeploymentCount(app.id);
	const { data: summary, isError: hasNoSummary } = useAppSummary(app.id);
	const production = useEnvironment(app, 'production').live;
	const staging = useEnvironment(app, 'staging').live;
	const live = [production, staging].filter((one) => one !== undefined);

	if (count === undefined) {
		return isError ? (
			<LoadFailed
				isNested
				title={text.failed}
				reason={page.failedReason}
				isRetrying={isFetching}
				onRetry={refetch}
			/>
		) : (
			<DetailLoader />
		);
	}
	if (count === 0) {
		return (
			<EmptyState
				isNested
				scene="deploy"
				title={text.empty}
				description={text.emptyReason}
				action={
					<ButtonLink
						href={`/apps/${app.id}/deployments/new/`}
						icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
					>
						{text.create}
					</ButtonLink>
				}
			/>
		);
	}
	return (
		<>
			<DetailHeader isNested title={text.all}>
				{text.choose}
			</DetailHeader>
			<AppNumbers summary={summary} isError={hasNoSummary} />
			{summary?.current.deployments !== 0 && !(hasNoSummary && !summary) && (
				<DailyChart hasTime summary={summary} isError={hasNoSummary} />
			)}
			<DetailSection icon={SealCheckIcon} title={text.liveNow}>
				{live.length > 0 ? (
					<DeploymentRows deployments={live} />
				) : (
					<p className="text-muted">{text.nothing}</p>
				)}
			</DetailSection>
		</>
	);
}
