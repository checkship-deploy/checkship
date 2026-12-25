import { PackageIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { RegistryLogo } from '@/components/brand/registry-logo';
import { RegistryYard } from '@/components/brand/yards';
import { DetailHeader, DetailSection } from '@/components/layout/detail';
import { REGISTRY_KIND_NAMES, REGISTRY_KINDS } from '@/lib/registries';
import { useTexts } from '@/lib/texts';
import { Arrive } from './arrive';

export function AllRegistries() {
	const { registries: text } = useTexts();
	return (
		<>
			<DetailHeader title={text.title} drawing={<RegistryYard />}>
				{text.description}
			</DetailHeader>
			<Arrive />
			<DetailSection icon={PackageIcon} title={text.addOne}>
				<ul className="grid grid-cols-2 gap-3 @min-[40rem]:grid-cols-5">
					{REGISTRY_KIND_NAMES.map((kind) => (
						<li key={kind} className="grid">
							<Link
								href={`/registries/new/?kind=${kind}`}
								className="grid justify-items-center gap-2 rounded-md border border-line px-2 py-5 text-center font-medium transition-colors hover:bg-subtle"
							>
								<RegistryLogo kind={kind} size={32} />
								{REGISTRY_KINDS[kind].short || text.other}
							</Link>
						</li>
					))}
				</ul>
			</DetailSection>
		</>
	);
}
