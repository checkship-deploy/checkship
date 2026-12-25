import type { ReactNode } from 'react';

/** Names and values, one below the other with a line between. */
export const Facts = ({ facts }: { facts: [name: string, value: ReactNode][] }) => (
	<dl className="grid">
		{facts.map(([name, value]) => (
			<div
				key={name}
				className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-line py-(--row-space) not-first:border-t first:pt-0"
			>
				<dt className="text-muted">{name}</dt>
				<dd className="min-w-0 text-right [overflow-wrap:anywhere]">{value}</dd>
			</div>
		))}
	</dl>
);
