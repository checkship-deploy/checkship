/** One page for every number, as for the ID above it. */
export const generateStaticParams = () => [{ number: '__number__' }];

export default function DeploymentLayout({
	children
}: LayoutProps<'/apps/[id]/deployments/[number]'>) {
	return children;
}
