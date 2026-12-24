import { Suspense } from 'react';
import { VariablesPage } from '@/components/apps/settings/variables-page';

export default function AppVariablesPage() {
	return (
		// The environment is in the address, which only the browser knows.
		<Suspense>
			<VariablesPage />
		</Suspense>
	);
}
