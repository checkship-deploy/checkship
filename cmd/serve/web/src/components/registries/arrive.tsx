import { HardDrivesIcon, PlugsIcon } from '@phosphor-icons/react/ssr';
import { Logo } from '@/components/brand/logo';
import { RegistryLogo } from '@/components/brand/registry-logo';
import { DetailSection } from '@/components/layout/detail';
import { Path } from '@/components/ui/path';
import type { Registry } from '@/lib/queries';
import { registryKind } from '@/lib/registries';
import { useTexts } from '@/lib/texts';

/** The way of an image, from one registry or from any of them. */
export function Arrive({ registry }: { registry?: Registry }) {
	const { arrive: text } = useTexts().registries;
	const user = registry?.credentials?.username;
	const signIn = registry ? (user ? text.signsInAs(user) : text.noSignIn) : text.signsIn;
	return (
		<DetailSection icon={PlugsIcon} title={text.title}>
			<Path
				label={text.title}
				steps={[
					{
						icon: <RegistryLogo kind={registry ? registryKind(registry.url) : 'other'} />,
						title: registry?.name ?? text.private,
						note: text.keeps
					},
					{ icon: <Logo size={20} />, title: 'checkship', note: signIn },
					{
						icon: <HardDrivesIcon size={20} weight="duotone" aria-hidden="true" />,
						title: text.targets,
						note: text.pulls
					}
				]}
			/>
		</DetailSection>
	);
}
