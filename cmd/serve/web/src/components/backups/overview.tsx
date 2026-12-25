'use client';

import { FilterBar, useFilters } from '@/components/overview/filters';
import { Stale } from '@/components/overview/overview';
import { Ghosts, Strip } from '@/components/overview/parts';
import { useAllBackups } from '@/lib/app-queries';
import { useTexts } from '@/lib/texts';
import { BackupsAttention } from './attention';
import { FirstBackup, NothingToBackUp } from './first-backup';
import { BackupsNow } from './now';
import { BackupsFailed, BackupsHeader } from './parts';
import { BackupsPeriod } from './period';
import { Reach } from './reach';
import { usePlaces } from './use-places';

/** How far back someone can go, what needs them, and where the copies are. */
export function BackupsOverview() {
	const text = useTexts().backups;
	const { filters, setFilters } = useFilters();
	const query = useAllBackups();
	const { data: backups } = query;
	const places = usePlaces(backups);
	const { found } = places;

	if (!backups && query.errorUpdateCount > 0) {
		return <BackupsFailed title={text.failed} query={query} />;
	}
	if (backups?.length === 0 && found && !found.isReading && found.unread === 0) {
		return found.places.length > 0 ? <FirstBackup places={found.places} /> : <NothingToBackUp />;
	}
	return (
		<>
			{!backups && (
				<p role="status" className="sr-only">
					{text.loading}
				</p>
			)}
			<BackupsHeader tab="overview" />
			{backups && query.isError && <Stale query={query} />}
			<Reach {...places} backups={backups} />
			{backups && found && <BackupsAttention backups={backups} places={found.places} />}
			{(!backups || backups.length > 0) && (
				<>
					<BackupsNow backups={backups} />
					<div>
						<FilterBar filters={filters} onChange={setFilters} isForNumbers isRangeOnly />
						{backups ? (
							<BackupsPeriod backups={backups} range={filters.range} />
						) : (
							<Strip className="px-(--gutter) py-(--header-space)">
								<Ghosts count={6} />
							</Strip>
						)}
					</div>
				</>
			)}
		</>
	);
}
