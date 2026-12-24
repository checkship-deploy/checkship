import { ArchiveIcon, FileCodeIcon, GitBranchIcon } from '@phosphor-icons/react/ssr';
import type { Source } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

const ICONS = { git: GitBranchIcon, raw: FileCodeIcon, archive: ArchiveIcon };

export function SourceIcon({ source, size = 16 }: { source: Source; size?: 16 | 20 }) {
	const Icon = ICONS[source.discriminator];
	return (
		<Icon
			size={size}
			weight={size === 20 ? 'duotone' : 'regular'}
			aria-hidden="true"
			className="shrink-0 self-center"
		/>
	);
}

/** What a deployment was made from: a branch and its commit, or the kind of file. */
export function SourceName({ source }: { source: Source }) {
	const { sources } = useTexts().apps.deployments;
	if (source.discriminator !== 'git') return sources[source.discriminator];
	return (
		<span className="[overflow-wrap:anywhere]">
			<code className="font-mono text-[0.925em]">{source.data.branch}</code>{' '}
			<code className="font-mono text-[0.925em] text-muted">{source.data.hash.slice(0, 7)}</code>
		</span>
	);
}
