'use client';

import type { ReactNode } from 'react';
import { DetailLoader } from '@/components/layout/detail';
import { LoadFailed } from '@/components/states/problems';
import { useApps, useTargets, type App, type Target } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

type ReadyProps = { children: (apps: App[], targets: Target[]) => ReactNode };

/** For a form that starts from the names and the targets there are. */
export function Ready({ children }: ReadyProps) {
	const text = useTexts().apps;
	const apps = useApps();
	const targets = useTargets();
	if (apps.data && targets.data) return children(apps.data, targets.data);
	if (apps.isError || targets.isError) {
		return (
			<LoadFailed
				title={text.failed}
				reason={text.failedReason}
				isRetrying={apps.isFetching || targets.isFetching}
				onRetry={() => {
					apps.refetch();
					targets.refetch();
				}}
			/>
		);
	}
	return <DetailLoader />;
}
