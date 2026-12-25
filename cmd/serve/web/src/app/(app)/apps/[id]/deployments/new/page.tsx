import { Suspense } from 'react';
import { NewDeployment } from '@/components/apps/deployments/new-deployment';

export default function NewDeploymentPage() {
	return (
		// The environment can be in the address, which only the browser knows.
		<Suspense>
			<NewDeployment />
		</Suspense>
	);
}
