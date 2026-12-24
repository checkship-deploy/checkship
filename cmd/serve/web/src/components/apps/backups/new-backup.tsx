'use client';

import { ArchiveIcon, CloudArrowUpIcon, HardDrivesIcon } from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import { EnvironmentSwitch } from '@/components/apps/environment';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { SectionLoader } from '@/components/states/loaders';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Checks } from '@/components/ui/checks';
import { DateTime } from '@/components/ui/date-time';
import { Notice } from '@/components/ui/notice';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import { useBackups, useVolumes, type Backup } from '@/lib/app-queries';
import { formatBytes, lastVolumeBackup } from '@/lib/backups';
import { useBackupStorage, useTargets, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { useBackupError } from './state';
import { VolumeTicks } from './volume-ticks';

export function NewBackup() {
	const { apps, actions, common, locale } = useTexts();
	const { backups: words } = apps;
	const text = words.make;
	const { app } = useCurrentApp();
	const client = useQueryClient();
	const router = useRouter();
	const notSaved = useNotSaved();
	const errorOf = useBackupError();
	const list = `/apps/${app.id}/backups/`;
	const [environment, setEnvironment] = useState<Environment>('production');
	const [without, setWithout] = useState<string[]>([]);
	const [hasStop, setHasStop] = useState(true);
	const { data, isError } = useVolumes(app.id, environment);
	const { data: backups = [] } = useBackups(app.id);
	const volumes = data?.volumes ?? [];
	const chosen = volumes.map(({ key }) => key).filter((key) => !without.includes(key));

	const { problems, setProblems, isBusy, submit } = useSubmit<never>({
		check: () => ({}),
		send: async () => {
			const backup = await api<Backup>('POST', `/apps/${app.id}/backups`, {
				environment,
				// None means all of them, with the ones added until it starts.
				volumes: chosen.length === volumes.length ? [] : chosen,
				stop_containers: hasStop
			});
			await client.invalidateQueries({ queryKey: ['apps', app.id, 'backups'] });
			router.push(`${list}${backup.id}/`);
		},
		explain: (error) => ({
			form: error.code in words.errors ? errorOf(error.code) : notSaved(error)
		})
	});

	return (
		<>
			<DetailHeader isNested title={words.backUp}>
				{text.what}
			</DetailHeader>
			<Halves aside={<Where />} asideLabel={text.where}>
				<form noValidate onSubmit={submit} className="grid justify-items-start gap-6">
					<div className="grid gap-2">
						<span className="font-medium">{common.environment}</span>
						<EnvironmentSwitch
							name="backup-environment"
							value={environment}
							onChange={(environment) => {
								setEnvironment(environment);
								setWithout([]);
								setProblems({});
							}}
						/>
					</div>
					{!data ? (
						isError ? (
							<Notice>{words.unreachable(app[environment].target.name)}</Notice>
						) : (
							<SectionLoader label={words.reading} />
						)
					) : volumes.length === 0 ? (
						<Notice kind="warning">
							{text.nothing(common.environments[environment].toLowerCase())}
						</Notice>
					) : (
						<>
							<VolumeTicks
								volumes={volumes.map(({ key, services }) => {
									const last = lastVolumeBackup(backups, environment, key);
									return {
										key,
										note: (
											<>
												{services.length > 0 && `${words.usedBy(services.join(', '))}, `}
												{last ? (
													<>
														{words.lastBackup} <DateTime value={last.at} />,{' '}
														{formatBytes(last.size, locale)}
													</>
												) : (
													words.neverBefore
												)}
											</>
										)
									};
								})}
								without={without}
								onChange={setWithout}
							/>
							<TickBox
								label={text.stop}
								hint={hasStop ? text.stopped : text.notStopped}
								isTicked={hasStop}
								onChange={setHasStop}
							/>
						</>
					)}
					<NotSaved>{problems.form}</NotSaved>
					<div className="flex flex-wrap items-center gap-3">
						<Button
							type="submit"
							variant="primary"
							icon={<ArchiveIcon size={16} aria-hidden="true" />}
							isLoading={isBusy}
							isDisabled={chosen.length === 0}
							loadingLabel={words.trying}
						>
							{chosen.length ? text.submit(words.volumes(chosen.length)) : words.backUp}
						</Button>
						<ButtonLink href={list}>{actions.cancel}</ButtonLink>
					</div>
				</form>
			</Halves>
		</>
	);
}

/** Where the copies are kept. */
function Where() {
	const text = useTexts().apps.backups.make;
	const { data: storage } = useBackupStorage();
	const { data: targets } = useTargets();
	const places: [Icon, ReactNode][] = [[HardDrivesIcon, text.thisServer]];
	if (storage?.mode === 'builtin') {
		const target = targets?.find(({ id }) => id === storage.target_id);
		places.push([CloudArrowUpIcon, text.builtin(target?.name ?? '…')]);
	} else if (storage?.mode === 'external') {
		places.push([CloudArrowUpIcon, storage.bucket ? text.bucket(storage.bucket) : text.external]);
	}
	return (
		<div className="grid gap-4">
			<h2 className="text-lg font-semibold">{text.where}</h2>
			<Checks items={places} />
			{/* The page is still in ../front. */}
			<a href="/backups/storage" className="underline underline-offset-4">
				{text.change}
			</a>
		</div>
	);
}
