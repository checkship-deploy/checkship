import { Suspense } from 'react';
import { NewBackup } from '@/components/backups/new-form';

/** What it shows is in the address, so it is only known in the browser. */
export default function NewBackupPage() {
	return (
		<Suspense>
			<NewBackup />
		</Suspense>
	);
}
