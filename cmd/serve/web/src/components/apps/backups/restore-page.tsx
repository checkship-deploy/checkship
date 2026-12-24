'use client';

import {
	ArchiveIcon,
	ClockCounterClockwiseIcon,
	CopyIcon,
	PathIcon,
	PlayIcon,
	StopIcon
} from '@phosphor-icons/react/ssr';
import type { Icon } from '@phosphor-icons/react';
import { useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import { EnvironmentSwitch } from '@/components/apps/environment';
import { Alert, DetailHeader, DetailSection } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Path } from '@/components/ui/path';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { SelectField } from '@/components/ui/select-field';
import { TickBox } from '@/components/ui/tick-box';
import { api } from '@/lib/api';
import { useBackup, useVolumes, type BackupDetail } from '@/lib/app-queries';
import { formatBytes } from '@/lib/backups';
import { formatDate } from '@/lib/dates';
import { useApps, type Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { BackupPage } from './backup-page';
import { VolumeTicks } from './volume-ticks';

export function RestorePage() {
	const { app } = useCurrentApp();
	const { backup: id } = useParams<{ backup: string }>();
	const { data } = useBackup(id);
	const { data: apps } = useApps();
	// While it loads, or when there is nothing to restore, its own page says why.
	if (!data?.result || data.app.id !== app.id || !apps) return <BackupPage />;
	return <Restore key={id} backup={data} result={data.result} />;
}

type RestoreProps = { backup: BackupDetail; result: NonNullable<BackupDetail['result']> };

function Restore({ backup, result }: RestoreProps) {
	const { apps, actions, common, locale } = useTexts();
	const { backups: words } = apps;
	const text = words.restorePage;
	const { app } = useCurrentApp();
	const client = useQueryClient();
	const router = useRouter();
	const note = useNote();
	const { data: all = [] } = useApps();
	const [into, setInto] = useState(app.id);
	const [environment, setEnvironment] = useState<Environment>(backup.environment);
	const [without, setWithout] = useState<string[]>([]);
	const [hasSnapshot, setHasSnapshot] = useState(true);
	const [isAsking, setIsAsking] = useState(false);
	const { data: there } = useVolumes(into, environment);

	const page = `/apps/${app.id}/backups/${backup.id}/`;
	const chosen = result.volumes.map(({ key }) => key).filter((key) => !without.includes(key));
	const names = chosen.join(', ');
	const isSame = into === app.id && environment === backup.environment;
	const destination = all.find(({ id }) => id === into)?.name ?? app.name;

	const steps: [Icon, string, string?][] = [
		[ArchiveIcon, text.steps.check, text.steps.checksum],
		[StopIcon, text.steps.stop, text.steps.whatUses],
		[ClockCounterClockwiseIcon, text.steps.replace, names || text.steps.nothing],
		[PlayIcon, text.steps.start]
	];
	if (hasSnapshot) steps.splice(1, 0, [CopyIcon, text.steps.snapshot, text.steps.goBack]);

	const restore = async () => {
		await api('POST', `/backups/${backup.id}/restore`, {
			app_id: into,
			environment,
			volumes: chosen,
			snapshot_first: hasSnapshot
		});
		await Promise.all([
			client.invalidateQueries({ queryKey: ['backups', backup.id] }),
			client.invalidateQueries({ queryKey: ['apps', into] })
		]);
		note(text.started, page);
		router.push(page);
	};

	return (
		<>
			<DetailHeader isNested title={words.restore}>
				{text.from(
					formatDate(backup.requested_at, locale, 'exact'),
					formatBytes(result.size, locale)
				)}
			</DetailHeader>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					if (chosen.length > 0) setIsAsking(true);
				}}
			>
				{/* What was agreed to can't change while the question is open. */}
				<fieldset
					disabled={isAsking}
					className="relative w-full border-b border-line px-(--gutter) py-(--header-space)"
				>
					<div className="grid max-w-2xl gap-6">
						<div className="grid gap-2">
							<div className="grid items-start gap-5 @min-[34rem]:grid-cols-[minmax(0,1fr)_auto]">
								<SelectField
									id="restore-into"
									label={text.into}
									options={all
										.filter((one) => !one.cleanup_requested_at)
										.map(({ id, name }) => [id, name])}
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
							<p className="text-sm text-muted">{isSame ? text.same : text.other}</p>
						</div>
						<VolumeTicks
							volumes={result.volumes.map(({ key, size }) => ({
								key,
								note: [
									formatBytes(size, locale),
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
							hint={!hasSnapshot && text.noSnapshot}
							isTicked={hasSnapshot}
							onChange={setHasSnapshot}
						/>
					</div>
					<EdgeMark />
				</fieldset>
				<DetailSection icon={PathIcon} title={text.plan}>
					<Path
						label={text.plan}
						steps={steps.map(([Icon, title, note]) => ({
							icon: <Icon size={20} weight="duotone" aria-hidden="true" />,
							title,
							note
						}))}
					/>
					<p className="mt-6 max-w-[75ch] text-sm text-muted">{text.waits}</p>
				</DetailSection>
				{isAsking ? (
					<Alert>
						<Question
							text={
								<>
									<Rich>
										{text.question(
											names,
											destination,
											common.environments[environment].toLowerCase()
										)}
									</Rich>{' '}
									{hasSnapshot ? text.backedUpFirst : text.lost}
								</>
							}
							confirm={text.confirm}
							confirming={words.trying}
							refusals={words.errors}
							onConfirm={restore}
							onCancel={() => setIsAsking(false)}
						/>
					</Alert>
				) : (
					<div className="flex flex-wrap items-center gap-3 px-(--gutter) py-(--header-space)">
						<Button
							type="submit"
							variant="primary"
							icon={<ClockCounterClockwiseIcon size={16} aria-hidden="true" />}
							isDisabled={chosen.length === 0}
						>
							{chosen.length ? text.submit(words.volumes(chosen.length)) : words.restore}
						</Button>
						<ButtonLink href={page}>{actions.cancel}</ButtonLink>
					</div>
				)}
			</form>
		</>
	);
}
