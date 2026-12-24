import type { ReactNode } from 'react';

/** What to do, one after the other. */
export const Steps = ({ items }: { items: ReactNode[] }) => (
	<ol className="grid gap-3">
		{items.map((item, index) => (
			<li key={index} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3">
				<StepNumber>{index + 1}</StepNumber>
				<div className="min-w-0 [overflow-wrap:anywhere]">{item}</div>
			</li>
		))}
	</ol>
);

export const StepNumber = ({ children }: { children: number }) => (
	<span
		aria-hidden="true"
		className="grid size-6 place-items-center rounded-md border border-control text-xs tabular-nums"
	>
		{children}
	</span>
);
