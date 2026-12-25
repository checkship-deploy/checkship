import { PackageIcon } from '@phosphor-icons/react/ssr';
import type { RegistryKind } from '@/lib/registries';
import { REGISTRY_LOGOS, type RegistryLogoData } from '@/lib/registry-logos';

/** The mark of a registry, in its own colors. Always next to its name. */
export function RegistryLogo({ kind, size = 20 }: { kind: RegistryKind; size?: number }) {
	if (kind === 'other') {
		return <PackageIcon size={size} aria-hidden="true" className="shrink-0 text-muted" />;
	}
	const { viewBox, fill = 'currentColor', shapes }: RegistryLogoData = REGISTRY_LOGOS[kind];
	return (
		<svg
			viewBox={viewBox}
			width={size}
			height={size}
			fill={fill}
			aria-hidden="true"
			className="shrink-0 text-foreground"
		>
			{shapes.map((shape) =>
				shape.kind === 'path' ? (
					<path key={shape.data} d={shape.data} fill={shape.fill} />
				) : (
					<polygon key={shape.data} points={shape.data} fill={shape.fill} />
				)
			)}
		</svg>
	);
}
