'use client';

import { Suspense } from 'react';
import { NewRegistry } from '@/components/registries/new-registry';
import { useRegistries } from '@/lib/queries';

export default function NewRegistryPage() {
	const { data: registries = [] } = useRegistries();
	return (
		// The exported page can't know what is after the ? in its address.
		<Suspense>
			<NewRegistry registries={registries} />
		</Suspense>
	);
}
