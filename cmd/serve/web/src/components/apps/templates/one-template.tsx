'use client';

import { Ready } from '@/components/apps/ready';
import { templateById } from '@/lib/templates/catalog';
import { TemplatePage } from './template-page';

export function OneTemplate({ id }: { id: string }) {
	const template = templateById(id);
	return (
		template && (
			<Ready>
				{(apps, targets) => (
					<TemplatePage key={id} template={template} apps={apps} targets={targets} />
				)}
			</Ready>
		)
	);
}
