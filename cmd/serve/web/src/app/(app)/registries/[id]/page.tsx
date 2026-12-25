'use client';

import { useParams } from 'next/navigation';
import { RegistryPage } from '@/components/registries/registry-page';
import { useRegistries } from '@/lib/queries';

export default function OneRegistryPage() {
	const { id } = useParams<{ id: string }>();
	const { data: registries = [] } = useRegistries();
	const registry = registries.find((one) => one.id === id);
	return registry && <RegistryPage key={id} registry={registry} registries={registries} />;
}
