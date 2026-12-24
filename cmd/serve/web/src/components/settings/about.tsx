'use client';

import type { ReactNode } from 'react';
import { DateTime } from '@/components/ui/date-time';
import { DOCS, SOURCE } from '@/lib/links';
import { useVersion } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

const LINK = 'quiet-link inline-flex items-center pointer-coarse:min-h-11';

export function About({ registeredAt }: { registeredAt: string }) {
	const text = useTexts().about;
	const { data } = useVersion();
	const facts: [string, ReactNode][] = [
		// Builds from source add the whole commit to it. Seven letters are enough to find it.
		[text.version, data?.version.replace(/-([0-9a-f]{7})[0-9a-f]+$/, '-$1')],
		[text.created, <DateTime key="created" value={registeredAt} />],
		[
			text.backups,
			// Still in ../front, so it needs a full page load.
			<a key="backups" href="/backups/storage/" className={LINK}>
				{text.backupStorage}
			</a>
		],
		[
			text.project,
			<span key="project" className="flex flex-wrap gap-x-4 gap-y-1">
				{[
					[DOCS, 'Documentation'],
					[SOURCE, text.source],
					[`${DOCS}/contributing/credits.html`, text.credits]
				].map(([href, label]) => (
					<a key={href} href={href} target="_blank" rel="noopener" className={LINK}>
						{label}
					</a>
				))}
			</span>
		]
	];
	return (
		<dl>
			{facts.map(([name, value]) => (
				<div
					key={name}
					className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-line py-(--row-space) not-last:border-b first:pt-0 last:pb-0"
				>
					<dt className="text-muted">{name}</dt>
					<dd>{value}</dd>
				</div>
			))}
		</dl>
	);
}
