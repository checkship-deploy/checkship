import { OneTemplate } from '@/components/apps/templates/one-template';
import { templates } from '@/lib/templates/catalog';

export const generateStaticParams = () => templates.map(({ id }) => ({ template: id }));

export default async function TemplateRoute({ params }: PageProps<'/apps/templates/[template]'>) {
	return <OneTemplate id={(await params).template} />;
}
