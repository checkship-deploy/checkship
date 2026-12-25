import { Suspense } from 'react';
import { BackupsOverview } from '@/components/backups/overview';

/** What it shows is in the address, so it is only known in the browser. */
export default function BackupsPage() {
	return (
		<Suspense>
			<BackupsOverview />
		</Suspense>
	);
}
