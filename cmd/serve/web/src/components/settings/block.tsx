import type { ReactNode } from 'react';

type BlockProps = { title?: string; description?: ReactNode; children: ReactNode };

/** A second or third thing inside a section, under a line. */
export const Block = ({ title, description, children }: BlockProps) => (
	<div className="mt-8 border-t border-line pt-8">
		{title && <h3 className="font-medium">{title}</h3>}
		{description && <p className="mt-1 mb-3 text-muted">{description}</p>}
		{children}
	</div>
);
