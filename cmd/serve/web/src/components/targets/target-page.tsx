'use client';

import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { useTargets } from '@/lib/queries';
import { targetState } from '@/lib/targets';
import { TargetHeader } from './target-header';

/** The target of this address. The layout above shows this page only when there is one. */
export function useCurrentTarget() {
	const { id } = useParams<{ id: string }>();
	const { data: targets = [] } = useTargets();
	return { target: targets.find((target) => target.id === id), targets };
}

export function TargetPage({ children }: { children: ReactNode }) {
	const { target } = useCurrentTarget();
	if (!target) return null;
	return (
		<>
			<TargetHeader key={target.id} target={target} />
			{targetState(target) !== 'deleting' && children}
		</>
	);
}
