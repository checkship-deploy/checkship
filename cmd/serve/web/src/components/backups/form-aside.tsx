import type { Icon } from '@phosphor-icons/react';
import type { ReactNode } from 'react';
import { Down } from './parts';

type FormAsideProps = {
	icon: Icon;
	title: string;
	items: Parameters<typeof Down>[0]['items'];
	children?: ReactNode;
};

/** Beside a form: what sending it does. */
export const FormAside = ({ icon: TitleIcon, title, items, children }: FormAsideProps) => (
	<>
		<h2 className="mb-5 flex items-center gap-2.5 text-lg font-semibold">
			<TitleIcon size={20} weight="duotone" aria-hidden="true" className="text-muted" />
			{title}
		</h2>
		<Down items={items} />
		{children && <div className="mt-6 grid gap-3 text-sm text-muted">{children}</div>}
	</>
);
