import type { ReactNode } from 'react';

type Share = { name: string; value: number; text: ReactNode; note?: ReactNode };

/** How much each of a few things is, as a bar beside its name. The longest one is the most. */
export function Shares({ items }: { items: Share[] }) {
	const top = Math.max(1, ...items.map(({ value }) => value));
	return (
		<ul className="grid">
			{items.map(({ name, value, text, note }) => (
				<li
					key={name}
					className="grid min-h-10 grid-cols-[8rem_minmax(0,1fr)_auto] items-center gap-4 @min-[40rem]:grid-cols-[11rem_minmax(0,1fr)_auto]"
				>
					<span className="[overflow-wrap:anywhere]">{name}</span>
					<span aria-hidden="true" className="h-3 border-l border-control">
						<i className="block h-full bg-brand" style={{ width: `${(value / top) * 100}%` }} />
					</span>
					<span className="flex justify-end gap-4 text-right whitespace-nowrap tabular-nums">
						<span className="min-w-8">{text}</span>
						{note && <span className="w-24 text-sm text-muted @max-[40rem]:hidden">{note}</span>}
					</span>
				</li>
			))}
		</ul>
	);
}
