import { DeploymentPanes } from '@/components/apps/deployments/deployment-list';

export default function DeploymentsLayout({ children }: LayoutProps<'/apps/[id]/deployments'>) {
	return <DeploymentPanes>{children}</DeploymentPanes>;
}
