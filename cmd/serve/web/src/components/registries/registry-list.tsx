import { RegistryLogo } from '@/components/brand/registry-logo';
import { ListRow } from '@/components/layout/panes';
import type { Registry } from '@/lib/queries';
import { registryKind } from '@/lib/registries';
import { useTexts } from '@/lib/texts';

export function RegistryList({ registries }: { registries: Registry[] }) {
	const { registries: text } = useTexts();
	return (
		<nav aria-label={text.title}>
			{registries.map(({ id, name, url, credentials }) => (
				<ListRow
					key={id}
					href={`/registries/${id}/`}
					icon={<RegistryLogo kind={registryKind(url)} size={24} />}
					title={name}
					note={credentials ? text.signedInAs(credentials.username) : text.noSignIn}
				/>
			))}
		</nav>
	);
}
