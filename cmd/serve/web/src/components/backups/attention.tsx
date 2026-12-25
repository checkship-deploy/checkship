'use client';

import { FirstAidIcon, WarningIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { Issues, Row, type Issue } from '@/components/overview/attention';
import { Block, Strip, useAge } from '@/components/overview/parts';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import type { Backup } from '@/lib/app-queries';
import { isCancelled, isGood, type Place } from '@/lib/backups';
import { useApps, useBackupStorage } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useBackupActions, useBackupError } from './parts';

const bad = <XCircleIcon size={20} aria-hidden="true" className="text-danger" />;
const warning = <WarningIcon size={20} aria-hidden="true" className="text-warning" />;

type AttentionProps = { backups: Backup[]; places: Place[] };

/** Only what someone can act on. With nothing to do it is not there at all. */
export function BackupsAttention({ backups, places }: AttentionProps) {
	const texts = useTexts();
	const text = texts.backups.attention;
	const { data: storage } = useBackupStorage();
	const { data: apps = [] } = useApps();
	const { run, running, problem } = useBackupActions();
	const errorOf = useBackupError();
	const age = useAge();
	const isDown = Boolean(storage && (storage.status === 'failed' || storage.problem));
	const rows: Issue[] = [];

	const seeStorage = (
		<ButtonLink size="compact" href="/backups/storage/">
			{text.seeWhy}
		</ButtonLink>
	);
	const refused = (id: string, note: string) =>
		problem?.id === id ? (
			<span role="alert" className="text-danger">
				{problem.text}
			</span>
		) : (
			note
		);

	if (isDown) {
		const row = (
			<Row icon={bad} title={text.storage} note={text.storageNote}>
				{seeStorage}
			</Row>
		);
		rows.push({ key: 'storage', row });
	}
	for (const { app, environment, backups: own } of places) {
		const last = own.find((one) => !isCancelled(one));
		const name = texts.backups.inEnvironment[environment];
		if (last?.status === 'failed') {
			const why = errorOf(last.error_code ?? '')[0];
			rows.push({
				key: last.id,
				row: (
					<Row
						icon={bad}
						title={text.lastFailed(app.name, name)}
						note={refused(last.id, `${why}, ${age(last.finished_at ?? last.requested_at)}.`)}
					>
						<Button
							size="compact"
							isLoading={running === `retry:${last.id}`}
							loadingLabel={texts.backups.starting}
							onClick={() => void run('retry', last.id)}
						>
							{texts.backups.tryAgain}
						</Button>
						<Link
							href={`/backups/${last.id}/`}
							className="inline-flex min-h-9 items-center text-muted underline underline-offset-4 hover:text-foreground pointer-coarse:min-h-11"
						>
							{text.details}
						</Link>
					</Row>
				)
			});
		}
		// A deployment since then started them again.
		const deployed = apps.find(({ id }) => id === app.id)?.latest_deployments[environment];
		const isOver = deployed && last && deployed.requested_at > last.requested_at;
		if (last?.not_running.length && !isOver) {
			rows.push({
				key: `stopped:${last.id}`,
				row: (
					<Row
						icon={bad}
						title={text.notRunning(last.not_running.join(', '), app.name)}
						note={text.notRunningNote}
					>
						<ButtonLink size="compact" href={`/apps/${app.id}/`}>
							{text.openApp}
						</ButtonLink>
					</Row>
				)
			});
		}
	}
	const only = backups.filter((one) => isGood(one) && one.store_error && one.local);
	if (only.length > 0 && !isDown) {
		const [{ id }] = only;
		rows.push({
			key: 'only',
			row: (
				<Row
					icon={warning}
					title={text.onlyHere(only.length)}
					note={refused(id, text.onlyHereNote)}
				>
					<Button
						size="compact"
						isLoading={running === `store:${id}`}
						loadingLabel={texts.backups.sending}
						onClick={() => void run('store', ...only.map(({ id }) => id))}
					>
						{texts.backups.sendAgain}
					</Button>
				</Row>
			)
		});
	}
	for (const { id, copies, error_code } of storage?.former ?? []) {
		if (!error_code || copies === 0) continue;
		const row = (
			<Row icon={warning} title={text.former(copies)} note={`${errorOf(error_code)[0]}.`}>
				{seeStorage}
			</Row>
		);
		rows.push({ key: `former:${id}`, row });
	}

	if (rows.length === 0) return null;
	return (
		<Strip>
			<Block icon={FirstAidIcon} title={text.title} count={rows.length}>
				<Issues rows={rows} />
			</Block>
		</Strip>
	);
}
