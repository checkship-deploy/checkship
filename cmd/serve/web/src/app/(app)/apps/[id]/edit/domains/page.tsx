import { Suspense } from 'react';
import { DomainsPage } from '@/components/apps/settings/domains-page';

export default function AppDomainsPage() {
	return (
		// The environment is in the address, which only the browser knows.
		<Suspense>
			<DomainsPage />
		</Suspense>
	);
}
