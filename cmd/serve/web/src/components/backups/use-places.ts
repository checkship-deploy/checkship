'use client';

import { useQueries } from '@tanstack/react-query';
import { volumesOf, type Backup } from '@/lib/app-queries';
import { placeKey, placesOf, type Place } from '@/lib/backups';
import { ENVIRONMENTS, useApps } from '@/lib/queries';
import { useNow } from '@/lib/use-now';

/** What an environment keeps rarely changes, and its target has to be asked. */
const VOLUMES_FRESH = 5 * 60_000;

export type Places = {
	places: Place[];
	/** Some targets still have to answer. */
	isReading: boolean;
	/** Environments nobody knows anything about, because their target didn't answer. */
	unread: number;
};

/**
 * The environments that keep data. Docker on their target knows it. Until that has answered, one
 * that was backed up before counts too.
 */
export function usePlaces(backups: Backup[] | undefined) {
	const query = useApps();
	const now = useNow(true, 30_000);
	const apps = (query.data ?? []).filter(({ cleanup_requested_at }) => !cleanup_requested_at);
	const deployed = apps.flatMap(({ id, latest_deployments }) =>
		ENVIRONMENTS.filter((environment) => latest_deployments[environment]).map((environment) => ({
			id,
			environment,
			key: placeKey(id, environment)
		}))
	);
	const answers = useQueries({
		queries: deployed.map(({ id, environment }) => ({
			...volumesOf(id, environment),
			staleTime: VOLUMES_FRESH
		}))
	});
	const known = new Set(
		(backups ?? []).map(({ app, environment }) => placeKey(app.id, environment))
	);
	const keys = new Set<string>();
	let unread = 0;
	deployed.forEach(({ key }, index) => {
		const { data, isError } = answers[index];
		if (data ? data.volumes.length > 0 : known.has(key)) keys.add(key);
		else if (!data && isError) unread++;
	});
	const found: Places | undefined = query.data &&
		backups && {
			places: placesOf(apps, backups, keys, now),
			isReading: answers.some(({ isPending }) => isPending),
			unread
		};
	return { found, now, query };
}
