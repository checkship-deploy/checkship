'use client';

import {
	ArchiveIcon,
	CloudArrowUpIcon,
	HardDriveIcon,
	HardDrivesIcon,
	MapPinIcon
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { EnvironmentSwitch, environmentOf } from '@/components/apps/environment';
import { NotSaved, useNotSaved } from '@/components/apps/not-saved';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { useAge } from '@/components/overview/parts';
import { SectionLoader } from '@/components/states/loaders';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Notice } from '@/components/ui/notice';
import { SelectField } from '@/components/ui/select-field';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import { useAllBackups, useVolumes, type Backup } from '@/lib/app-queries';
import { isGood, placeKey, usualSeconds } from '@/lib/backups';
import { formatDuration } from '@/lib/dates';
import { useBackupStorage, useTargets, type App, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useSubmit } from '@/lib/use-submit';
import { NothingToBackUp } from './first-backup';
import { FormAside } from './form-aside';
import {
	BackupsFailed,
	Hint,
	LeftOut,
	useHome,
	useIsDatabase,
	useRefusals,
	useSize
} from './parts';
import { usePlaces } from './use-places';
import { VolumeTicks } from './volume-ticks';

/** A copy of one environment. Under an application it is one of its two. */
export function NewBackup() {
	const { backups: words, common } = useTexts();
	const text = words.make;
	const { app: ownApp, isNested } = useHome();
	const query = useSearchParams();
	const all = useAllBackups();
	const { found, query: apps } = usePlaces(all.data);
	const [chosen, setChosen] = useState<{ app: string; environment: Environment } | undefined>(
		() => {
			const app = ownApp ?? query.get('app');
			const environment = environmentOf(query) ?? (ownApp ? 'production' : undefined);
			return app && environment ? { app, environment } : undefined;
		}
	);

	const header = (
		<DetailHeader isNested={isNested} title={text.title}>
			{text.what}
		</DetailHeader>
	);
	const [first] = found?.places ?? [];
	// The one that needs it most, until someone chooses.
	const what = chosen ?? (first && { app: first.app.id, environment: first.environment });
	const app = apps.data?.find(({ id }) => id === what?.app);

	if (!apps.data && apps.isError) return <BackupsFailed title={words.failed} query={apps} />;
	if (!app || !what) {
		if (found && !found.isReading && found.places.length === 0) return <NothingToBackUp />;
		return (
			<>
				{header}
				<div className="px-(--gutter) py-(--header-space)">
					<SectionLoader label={text.reading} />
				</div>
			</>
		);
	}

	const { environment } = what;
	const key = placeKey(app.id, environment);
	const options = (found?.places ?? []).map((place): [string, string] => [
		place.key,
		`${place.app.name}, ${common.environments[place.environment]}`
	]);
	// One that was asked for stays, also while its target has not answered.
	if (!options.some(([one]) => one === key)) {
		options.unshift([key, `${app.name}, ${common.environments[environment]}`]);
	}
	const picker = isNested ? (
		<div className="grid gap-2">
			<span className="font-medium">{common.environment}</span>
			<EnvironmentSwitch
				name="backup-environment"
				value={environment}
				onChange={(environment) => setChosen({ app: app.id, environment })}
			/>
		</div>
	) : (
		<SelectField
			id="backup-what"
			label={text.choose}
			options={options}
			value={key}
			onChange={(key) => {
				const place = found?.places.find((one) => one.key === key);
				if (place) setChosen({ app: place.app.id, environment: place.environment });
			}}
		/>
	);
	return (
		<>
			{header}
			<Form key={key} app={app} environment={environment} backups={all.data ?? []}>
				{picker}
			</Form>
		</>
	);
}

type FormProps = {
	app: App;
	environment: Environment;
	backups: Backup[];
	/** Chooses what it is about. */
	children: React.ReactNode;
};

function Form({ app, environment, backups, children }: FormProps) {
	const { backups: words, actions } = useTexts();
	const text = words.make;
	const { home } = useHome();
	const client = useQueryClient();
	const router = useRouter();
	const notSaved = useNotSaved();
	const refusals = useRefusals();
	const age = useAge();
	const size = useSize();
	const isDatabase = useIsDatabase()(app.id);
	const [without, setWithout] = useState<string[]>([]);
	const [hasStop, setHasStop] = useState(true);
	const { data, isError } = useVolumes(app.id, environment);
	const volumes = data?.volumes ?? [];
	const chosen = volumes.map(({ key }) => key).filter((key) => !without.includes(key));
	const last = backups.find(
		(one) => isGood(one) && one.app.id === app.id && one.environment === environment
	);
	const usual = usualSeconds(backups, app.id, environment);
	const target = app[`${environment}_target`];

	const { problems, isBusy, submit } = useSubmit<never>({
		check: () => ({}),
		send: async () => {
			const backup = await api<Backup>('POST', `/apps/${app.id}/backups`, {
				environment,
				// None means all of them, with the ones added until it starts.
				volumes: chosen.length === volumes.length ? [] : chosen,
				stop_containers: hasStop
			});
			await Promise.all(
				['backups', 'apps', 'jobs'].map((topic) => client.invalidateQueries({ queryKey: [topic] }))
			);
			router.push(`${home}${backup.id}/`);
		},
		explain: (error) => ({ form: refusals[error.code] ?? notSaved(error) })
	});

	return (
		<Halves aside={<Where app={app} target={target.name ?? '…'} />} asideLabel={text.where}>
			<form noValidate onSubmit={submit} className="grid max-w-2xl gap-6">
				<div className="grid gap-2">
					{children}
					<p className="text-sm text-muted">
						{last ? text.last(age(last.requested_at), size(last.result?.size ?? 0)) : text.never}
					</p>
				</div>
				{!data ? (
					isError ? (
						<Notice>{text.unreachable(target.name ?? '…')}</Notice>
					) : (
						<SectionLoader label={text.reading} />
					)
				) : volumes.length === 0 ? (
					<Notice kind="warning">{text.nothing(words.inEnvironment[environment])}</Notice>
				) : (
					<>
						<VolumeTicks
							volumes={volumes.map(({ key, services }) => ({
								key,
								note: services.length > 0 ? text.usedBy(services.join(', ')) : text.notUsed
							}))}
							without={without}
							onChange={setWithout}
						/>
						<TickBox
							label={text.stop}
							hint={
								!hasStop ? (
									<Hint>{isDatabase ? text.notStoppedDatabase : text.notStopped}</Hint>
								) : usual === undefined ? (
									text.stopped
								) : (
									text.stoppedFor(formatDuration(usual))
								)
							}
							isTicked={hasStop}
							onChange={setHasStop}
						/>
					</>
				)}
				{data && data.skipped.length > 0 && (
					<div className="-mt-4">
						<LeftOut mounts={data.skipped} />
					</div>
				)}
				<NotSaved>{problems.form}</NotSaved>
				<div className="flex flex-wrap items-center gap-3">
					<Button
						type="submit"
						variant="primary"
						icon={<ArchiveIcon size={16} aria-hidden="true" />}
						isLoading={isBusy}
						isDisabled={chosen.length === 0}
						loadingLabel={text.sending}
					>
						{chosen.length ? text.submit(words.volumes(chosen.length)) : words.reach.backUp}
					</Button>
					<ButtonLink href={home}>{actions.cancel}</ButtonLink>
				</div>
			</form>
		</Halves>
	);
}

/** Where the copies go. */
function Where({ app, target }: { app: App; target: string }) {
	const { make: text, where } = useTexts().backups;
	const { data: storage } = useBackupStorage();
	const { data: targets } = useTargets();
	const name = targets?.find(({ id }) => id === storage?.target_id)?.name ?? '…';
	return (
		<FormAside
			icon={MapPinIcon}
			title={text.where}
			items={[
				[HardDriveIcon, app.name, text.on(target)],
				[HardDrivesIcon, text.here, text.hereNote],
				storage?.mode === 'local'
					? [CloudArrowUpIcon, text.noStorage, text.noStorageNote]
					: [
							CloudArrowUpIcon,
							storage?.mode === 'external' ? storage.bucket : where.on(name),
							text.second
						]
			]}
		>
			<p>{text.leftOut}</p>
			<Link
				href="/backups/storage/"
				className="inline-flex items-center justify-self-start text-foreground underline underline-offset-4 pointer-coarse:min-h-11"
			>
				{text.change}
			</Link>
		</FormAside>
	);
}
