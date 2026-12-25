'use client';

import { AllTargets } from '@/components/targets/all-targets';
import { useTargets } from '@/lib/queries';

export default function TargetsPage() {
	const { data: targets = [] } = useTargets();
	return <AllTargets targets={targets} />;
}
