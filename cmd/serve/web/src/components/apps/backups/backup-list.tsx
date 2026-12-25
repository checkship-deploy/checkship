'use client';

import { HardDriveIcon, UploadSimpleIcon } from '@phosphor-icons/react/ssr';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import { AllRow, ListLoader, ListRow, Panes } from '@/components/layout/panes';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed } from '@/components/states/problems';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { useBackups, useVolumes, type Backup } from '@/lib/app-queries';
import { formatBytes } from '@/lib/backups';
import { useTexts } from '@/lib/texts';
import { groupByDay } from '@/lib/timeline';
import { useBackupState } from '@/components/backups/parts';

const STEP = 20;

/** Every backup of the application, and beside them the one that was chosen. */
export function BackupPanes({ children }: { children: ReactNode }) {
	const { apps, common, locale } = useTexts();
	const text = apps.backups;
	const { app } = useCurrentApp();
	const page = `/apps/${app.id}/backups/`;
	const path = usePathname();
	const isDeep = path !== page;
	const { data: backups, isError, isFetching, refetch } = useBackups(app.id);
	const volumes = [useVolumes(app.id, 'production').data, useVolumes(app.id, 'staging').data];
	const [most, setMost] = useState(STEP);
	const stateOf = useBackupState();

	if (!backups && isError) {
		return (
			<LoadFailed
				isNested
				title={text.failed}
				reason={text.failedReason}
				isRetrying={isFetching}
				onRetry={refetch}
			/>
		);
	}
	const isEmpty =
		backups?.length === 0 &&
		volumes.every((one) => one?.volumes.length === 0 && one.skipped.length === 0);
	if (isEmpty && !isDeep) {
		return (
			<EmptyState
				isNested
				scene="disk"
				title={text.noVolumes}
				description={text.noVolumesReason}
				action={<ButtonLink href={`/apps/${app.id}/compose/`}>{text.openCompose}</ButtonLink>}
			/>
		);
	}

	const row = (backup: Backup) => {
		const { id, status, environment, requested_at, result } = backup;
		const [icon, words] = stateOf(backup);
		const names = result?.volumes.map(({ key }) => key).join(', ');
		return (
			<ListRow
				key={id}
				href={`${page}${id}/`}
				icon={icon}
				title={(status === 'succeeded' && names) || words}
				note={
					<>
						<span className="sr-only">{words}, </span>
						{common.environments[environment]}
						{result && `, ${formatBytes(result.size, locale)}`}
					</>
				}
				end={
					<span className="shrink-0 text-sm text-muted tabular-nums">
						{new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(new Date(requested_at))}
					</span>
				}
			/>
		);
	};
	const upload = `${page}upload/`;
	const inUse = volumes.reduce((sum, one) => sum + (one?.volumes.length ?? 0), 0);

	return (
		<Panes
			title={text.title}
			action={
				<ButtonLink
					href={upload}
					size="compact"
					aria-current={path === upload ? 'page' : undefined}
					icon={<UploadSimpleIcon size={16} aria-hidden="true" />}
				>
					{text.upload}
				</ButtonLink>
			}
			isDeep={isDeep}
			back={{ href: page, label: text.all }}
			list={
				!backups ? (
					<ListLoader label={text.loading} />
				) : (
					<>
						<nav aria-label={text.title}>
							<AllRow
								href={page}
								icon={<HardDriveIcon size={20} aria-hidden="true" />}
								title="Volumes"
								note={volumes.some(Boolean) && text.inUse(inUse)}
							/>
							{groupByDay(backups.slice(0, most), ({ requested_at }) => requested_at, locale).map(
								({ key, label, items }) => (
									<section key={key} aria-label={label}>
										<h3 className="border-b border-line bg-subtle px-(--gutter) py-1.5 text-sm text-muted">
											{label}
										</h3>
										{items.map(row)}
									</section>
								)
							)}
						</nav>
						{backups.length === 0 && <p className="px-(--gutter) py-5 text-muted">{text.none}</p>}
						{backups.length > most && (
							<div className="flex items-center justify-between gap-3 px-(--gutter) py-4">
								<Button size="compact" onClick={() => setMost(most + STEP)}>
									{text.more}
								</Button>
								<span className="text-sm text-muted">{text.shown(most, backups.length)}</span>
							</div>
						)}
					</>
				)
			}
		>
			{children}
		</Panes>
	);
}
