'use client';

import { TargetOverview } from '@/components/targets/overview';
import { useCurrentTarget } from '@/components/targets/target-page';

export default function TargetOverviewPage() {
	const { target } = useCurrentTarget();
	return target && <TargetOverview key={target.id} target={target} />;
}
