import { Copyable, Site } from '@/components/ui/value';
import type { AppDetail, DeploymentDetail, Service } from '@/lib/app-queries';
import { addressesOf, bareUrl, socketAddresses } from '@/lib/app-state';
import { useTexts } from '@/lib/texts';

type ServiceAddressesProps = {
	app: Pick<AppDetail, 'name'>;
	service?: Service;
	/** The one that runs this service. */
	deployment?: DeploymentDetail;
};

/** Where one service answers. A database has a port to copy, a website a link to open. */
export function ServiceAddresses({ app, service, deployment }: ServiceAddressesProps) {
	const text = useTexts().apps.overview;
	const quiet = (words: string) => <span className="text-muted">{words}</span>;
	if (!service || !deployment) return quiet(text.services.notDeployed);

	const sites = addressesOf(service);
	const sockets = socketAddresses(deployment, app.name, deployment.environment).filter(
		(one) => one.service === service.name
	);
	if (sites.length + sockets.length === 0) {
		return quiet(service.entrypoints.length > 0 ? text.ownProxy : text.services.notPublic);
	}
	return (
		<span className="grid min-w-0 justify-items-start gap-1">
			{sites.map(({ url, isDefault }) => (
				<span key={url} className="max-w-full">
					<Site url={url} />
					{isDefault && <span className="ml-2 text-sm text-muted">{text.services.default}</span>}
				</span>
			))}
			{sockets
				.flatMap(({ outside, inside }) => [outside && bareUrl(outside), inside])
				.map((address) => address && <Copyable key={address} name={address} value={address} />)}
		</span>
	);
}
