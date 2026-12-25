import { ShippingContainerIcon } from '@phosphor-icons/react/ssr';
import { cn } from '@/lib/cn';
import type { App } from '@/lib/queries';
import { templateOfApp } from '@/lib/templates/recognise';
import type { Template } from '@/lib/templates/types';

/** The logo of a project, as it publishes it. Always next to its name, and nothing in it runs. */
export function TemplateLogo({ template, size = 20 }: { template: Template; size?: number }) {
	const { logo, logoDark, logoPlate } = template;
	const picture = (source: string, className?: string) => (
		// eslint-disable-next-line @next/next/no-img-element -- A small SVG: nothing to optimize.
		<img
			src={source}
			alt=""
			width={size}
			height={size}
			className={cn('shrink-0 object-contain', className)}
			style={{ width: size, height: size }}
		/>
	);
	// A dark mark without a light version stays readable on white.
	if (logoPlate) return picture(logo, 'rounded-md dark:bg-white dark:p-0.5');
	return (
		<>
			{picture(logo, logoDark && 'dark:hidden')}
			{logoDark && picture(logoDark, 'hidden dark:block')}
		</>
	);
}

/** What an application is recognised by: the logo of what it runs, or a container. */
export function AppMark({ app }: { app: Pick<App, 'latest_deployments'> }) {
	const template = templateOfApp(app);
	return template ? (
		<TemplateLogo template={template} size={24} />
	) : (
		<ShippingContainerIcon size={24} weight="duotone" aria-hidden="true" className="text-muted" />
	);
}
