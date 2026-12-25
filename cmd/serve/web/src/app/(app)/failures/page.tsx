'use client';

import { Suspense } from 'react';
import { Failures, FailuresCrumb } from '@/components/overview/failures';
import { AppShell } from '@/components/shell/app-shell';
import { useTexts } from '@/lib/texts';

export default function FailuresPage() {
	const { title } = useTexts().overview.failures;
	return (
		<AppShell
			crumb={
				<Suspense fallback={title}>
					<FailuresCrumb />
				</Suspense>
			}
		>
			<title>{`checkship - ${title}`}</title>
			{/* The filters are in the address, which only the browser knows. */}
			<Suspense>
				<Failures />
			</Suspense>
		</AppShell>
	);
}
