'use client';

import {
	ArchiveIcon,
	ClockCounterClockwiseIcon,
	FileMagnifyingGlassIcon,
	KeyIcon,
	PathIcon,
	PlayIcon,
	StopIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { EnvironmentSwitch } from '@/components/apps/environment';
import { DetailHeader, Halves } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { SelectField } from '@/components/ui/select-field';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import { useBackup, useVolumes, type BackupDetail } from '@/lib/app-queries';
import { formatDate } from '@/lib/dates';
import { useApps, type App, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { FormAside } from './form-aside';
import { OneBackup } from './one-backup';
import { Hint, useHome, useIsDatabase, useRefusals, useShortDate, useSize } from './parts';
import { VolumeTicks } from './volume-ticks';

export function RestoreBackup() {
	const { app } = useHome();
	const { backup: id } = useParams<{ backup: string }>();
	const { data } = useBackup(id);
	const { data: apps } = useApps();
	// While it loads, or when there is nothing to restore, its own page says why.
	if (!data?.result || !apps || (app && data.app.id !== app)) return <OneBackup />;
	return <RestoreForm key={id} backup={data} result={data.result} apps={apps} />;
}

type RestoreFormProps = {
	backup: BackupDetail;
	result: NonNullable<BackupDetail['result']>;
	apps: App[];
};

function RestoreForm({ backup, result, apps }: RestoreFormProps) {
	const { backups, actions, common, locale } = useTexts();
	const text = backups.restorePage;
	const { home, isNested } = useHome();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const size = useSize();
	const date = useShortDate();
	const refusals = useRefusals();
	const isDatabase = useIsDatabase();
	const choices = apps.filter((one) => !one.cleanup_requested_at);
	const isGone = !choices.some(({ id }) => id === backup.app.id);
	const [into, setInto] = useState(isGone ? '' : backup.app.id);
	const [environment, setEnvironment] = useState<Environment>(backup.environment);
	const [without, setWithout] = useState<string[]>([]);
	const [hasSnapshot, setHasSnapshot] = useState(true);
	const [isAsking, setIsAsking] = useState(false);
	const { data: there } = useVolumes(into, environment, into !== '');

	const page = `${home}${backup.id}/`;
	const chosen = result.volumes.map(({ key }) => key).filter((key) => !without.includes(key));
	const names = chosen.join(', ');
	const isSame = into === backup.app.id && environment === backup.environment;
	const destination = choices.find(({ id }) => id === into)?.name;
	const place = destination && `${destination}, ${backups.inEnvironment[environment]}`;
	const { steps } = text;
	const step = (icon: Icon, [title, note]: string[]): [Icon, string, string] => [icon, title, note];

	const restore = async () => {
		await api('POST', `/backups/${backup.id}/restore`, {
			app_id: into,
			environment,
			volumes: chosen,
			snapshot_first: hasSnapshot
		});
		await Promise.all(
			['backups', 'apps', 'jobs', 'volumes'].map((topic) =>
				client.invalidateQueries({ queryKey: [topic] })
			)
		);
		note(text.started, page);
		router.push(page);
	};

	return (
		<>
			<DetailHeader isNested={isNested} title={text.title}>
				<span className="flex flex-wrap gap-x-4 gap-y-1">
					<span className="text-foreground">
						{backup.app.name}, {common.environments[backup.environment]}
					</span>
					<span>{formatDate(backup.requested_at, locale, 'exact')}</span>
					<span>{size(result.size)}</span>
				</span>
			</DetailHeader>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					if (chosen.length > 0 && into) setIsAsking(true);
				}}
			>
				<Halves
					asideLabel={text.plan}
					aside={
						<FormAside
							icon={PathIcon}
							title={text.plan}
							items={[
								step(FileMagnifyingGlassIcon, steps.check),
								...(hasSnapshot ? [step(ArchiveIcon, steps.save)] : []),
								[StopIcon, steps.stop[0], place],
								[ClockCounterClockwiseIcon, steps.replace[0], names || steps.replace[1]],
								[PlayIcon, steps.start[0]]
							]}
						>
							{text.waits}
						</FormAside>
					}
				>
					{/* What was agreed to can't change while the question is open. */}
					<fieldset disabled={isAsking} className="grid max-w-2xl gap-6">
						<div className="grid items-start gap-5 @min-[52rem]:grid-cols-[minmax(0,1fr)_auto]">
							<SelectField
								id="restore-into"
								label={text.into}
								options={[
									...(into ? [] : [['', text.choose] as const]),
									...choices.map(({ id, name }) => [id, name] as const)
								]}
								value={into}
								onChange={setInto}
							/>
							<div className="grid gap-2">
								<span className="font-medium">{common.environment}</span>
								<EnvironmentSwitch
									name="restore-environment"
									value={environment}
									onChange={setEnvironment}
								/>
							</div>
						</div>
						<div role="status">
							{!into ? (
								<Hint>{text.deleted(backup.app.name)}</Hint>
							) : isSame ? (
								<Hint>{text.same}</Hint>
							) : (
								!isGone && (
									<p className="text-muted">
										{text.other(backup.app.name, backups.inEnvironment[backup.environment])}
									</p>
								)
							)}
						</div>
						<VolumeTicks
							volumes={result.volumes.map(({ key, size: room }) => ({
								key,
								note: [
									size(room),
									there &&
										(there.volumes.some((one) => one.key === key) ? text.replaces : text.isNew)
								]
									.filter(Boolean)
									.join(', ')
							}))}
							without={without}
							onChange={setWithout}
						/>
						<TickBox
							label={text.snapshot}
							hint={hasSnapshot ? text.snapshotNote : <Hint>{text.noSnapshot}</Hint>}
							isTicked={hasSnapshot}
							onChange={setHasSnapshot}
						/>
						{destination && !isSame && isDatabase(into) && (
							<div className="text-muted">
								<Hint icon={<KeyIcon size={16} aria-hidden="true" />}>
									{text.password(date(backup.requested_at), destination)}
								</Hint>
							</div>
						)}
					</fieldset>
					<div className="mt-7">
						{isAsking && destination ? (
							<div className="-mx-4 rounded-md bg-subtle p-4 [&_button]:bg-selected">
								<Question
									text={
										<>
											<Rich>
												{text.question(names, destination, backups.inEnvironment[environment])}
											</Rich>{' '}
											{hasSnapshot ? text.savedFirst : text.lost}
										</>
									}
									// Nothing brings it back.
									name={hasSnapshot ? undefined : destination}
									confirm={text.confirm}
									confirming={text.sending}
									refusals={refusals}
									onConfirm={restore}
									onCancel={() => setIsAsking(false)}
								/>
							</div>
						) : (
							<div className="flex flex-wrap items-center gap-3">
								<Button
									type="submit"
									variant="primary"
									icon={<ClockCounterClockwiseIcon size={16} aria-hidden="true" />}
									isDisabled={chosen.length === 0 || !into}
								>
									{chosen.length ? text.submit(backups.volumes(chosen.length)) : backups.restore}
								</Button>
								<ButtonLink href={page}>{actions.cancel}</ButtonLink>
							</div>
						)}
					</div>
				</Halves>
			</form>
		</>
	);
}
