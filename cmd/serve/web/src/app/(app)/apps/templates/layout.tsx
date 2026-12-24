'use client';

import { useParams } from 'next/navigation';
import {
	AllTemplates,
	TemplateFilters,
	TemplateRows,
	useTemplateFilter
} from '@/components/apps/templates/template-list';
import { Panes } from '@/components/layout/panes';
import { useTexts } from '@/lib/texts';

/** The whole width for the list, until one of them opens beside it. */
export default function TemplatesLayout({ children }: LayoutProps<'/apps/templates'>) {
	const { title } = useTexts().apps.templates;
	const { template } = useParams<{ template?: string }>();
	const [filter, onFilter] = useTemplateFilter();
	if (!template) return <AllTemplates filter={filter} onFilter={onFilter} />;
	return (
		<Panes
			isDeep
			title={title}
			action={null}
			search={
				<div className="grid shrink-0 gap-2 border-b border-line p-3">
					<TemplateFilters filter={filter} onFilter={onFilter} />
				</div>
			}
			list={<TemplateRows filter={filter} onFilter={onFilter} />}
		>
			{children}
		</Panes>
	);
}
