import { Suspense } from 'react';
import { AllBackups } from '@/components/backups/all-backups';

/** What it shows is in the address, so it is only known in the browser. */
export default function AllBackupsPage() {
	return (
		<Suspense>
			<AllBackups />
		</Suspense>
	);
}
