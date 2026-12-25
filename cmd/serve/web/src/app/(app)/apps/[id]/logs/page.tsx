import { Suspense } from 'react';
import { LogsPage } from '@/components/apps/logs-page';

export default function AppLogsPage() {
	return (
		// The environment and the service can be in the address, which only the browser knows.
		<Suspense>
			<LogsPage />
		</Suspense>
	);
}
