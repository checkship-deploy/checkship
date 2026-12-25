'use client';

import { TargetSettings } from '@/components/targets/settings';
import { useCurrentTarget } from '@/components/targets/target-page';

export default function TargetSettingsPage() {
	const { target, targets } = useCurrentTarget();
	return target && <TargetSettings key={target.id} target={target} targets={targets} />;
}
