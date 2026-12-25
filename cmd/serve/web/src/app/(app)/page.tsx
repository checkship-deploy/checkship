'use client';

import { Suspense } from 'react';
import { Overview } from '@/components/overview/overview';
import { AppShell } from '@/components/shell/app-shell';
import { useTexts } from '@/lib/texts';

export default function OverviewPage() {
	const { shell } = useTexts();
	return (
		<AppShell crumb={shell.overview}>
			<title>{`checkship - ${shell.overview}`}</title>
			{/* The filters are in the address, which only the browser knows. */}
			<Suspense>
				<Overview />
			</Suspense>
		</AppShell>
	);
}
