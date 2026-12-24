import { CheckCircleIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';

/** Says that something worked, next to what did it. */
export const Saved = ({ children }: { children: ReactNode }) => (
	<p role="status" className="flex gap-2 text-muted">
		<CheckCircleIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-success" />
		{children}
	</p>
);
