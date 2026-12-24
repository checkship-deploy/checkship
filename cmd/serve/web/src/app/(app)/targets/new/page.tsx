'use client';

import { NewTarget } from '@/components/targets/new-target';
import { useTargets } from '@/lib/queries';

export default function NewTargetPage() {
	const { data: targets = [] } = useTargets();
	return <NewTarget targets={targets} />;
}
