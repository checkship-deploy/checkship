'use client';

import {
	ArchiveIcon,
	ArrowsClockwiseIcon,
	CalendarBlankIcon,
	ChartBarIcon,
	CheckCircleIcon,
	HardDriveIcon,
	WarningIcon
} from '@phosphor-icons/react/ssr';
import { useState } from 'react';
import { useCurrentApp } from '@/components/apps/current-app';
import { EnvironmentSwitch } from '@/components/apps/environment';
import { LeftOut } from '@/components/backups/parts';
import {
	DetailHeader,
	DetailLoader,
	DetailSection,
	Numbers,
	type NumberCell
} from '@/components/layout/detail';
import { SectionLoader } from '@/components/states/loaders';
import { usePercent } from '@/components/targets/facts';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { ChartSection } from '@/components/ui/chart-section';
import { TwoLines } from '@/components/ui/data-table';
import { DateTime } from '@/components/ui/date-time';
import { Key, type Chart } from '@/components/ui/days-chart';
import { Notice } from '@/components/ui/notice';
import { Shares } from '@/components/ui/shares';
import { isBackupBusy, useBackups, useVolumes, type Backup } from '@/lib/app-queries';
import {
	backupDays,
	byTrigger,
	formatBytes,
	isCancelled,
	kept,
	lastVolumeBackup,
	roomByDay
} from '@/lib/backups';
import { cn } from '@/lib/cn';
import type { Environment } from '@/lib/queries';
import { useTexts } from '@/lib/texts';

/** After a week a backup is old. */
const OLD = 7 * 86_400_000;

/** What the application keeps on disk, and how its backups are doing. */
export function VolumesPage() {
	const { backups: text } = useTexts().apps;
	const { app } = useCurrentApp();
	const { data: backups } = useBackups(app.id);
	if (!backups) return <DetailLoader />;
	return (
		<>
			<DetailHeader
				isNested
				title="Volumes"
				actions={
					<ButtonLink
						href={`/apps/${app.id}/backups/new/`}
						icon={<ArchiveIcon size={16} aria-hidden="true" />}
					>
						{text.backUp}
					</ButtonLink>
				}
			>
				{text.what}
			</DetailHeader>
			<Figures backups={backups} />
			<OnDisk backups={backups} />
			{backups.length > 0 && (
				<>
					<LastDays backups={backups} />
					<LastWeeks backups={backups} />
				</>
			)}
		</>
	);
}

function Figures({ backups }: { backups: Backup[] }) {
	const { apps, common, locale } = useTexts();
	const text = apps.backups.numbers;
	const percent = usePercent();
	const { stored, local, last } = kept(backups);
	const over = backups.filter((one) => !isBackupBusy(one) && !isCancelled(one));
	const failed = over.filter(({ status }) => status === 'failed').length;
	if (over.length === 0) return null;

	const cells: NumberCell[] = [
		{ value: over.length, label: text.backups(over.length), note: text.failed(failed) },
		{ value: percent((over.length - failed) / over.length), label: text.worked },
		stored > 0
			? {
					value: formatBytes(stored, locale),
					label: text.stored,
					note: local > 0 && text.onlyLocal(formatBytes(local, locale))
				}
			: { value: formatBytes(local, locale), label: text.local }
	];
	if (last) {
		cells.unshift({
			value: <DateTime value={last.requested_at} />,
			label: text.last,
			note: common.environments[last.environment]
		});
	}
	return <Numbers cells={cells} />;
}

function OnDisk({ backups }: { backups: Backup[] }) {
	const { apps, common, actions, locale } = useTexts();
	const text = apps.backups;
	const { app } = useCurrentApp();
	const [environment, setEnvironment] = useState<Environment>('production');
	const { data, isError, isFetching, refetch } = useVolumes(app.id, environment);
	const [now] = useState(() => Date.now());

	return (
		<DetailSection
			icon={HardDriveIcon}
			title={text.onDisk}
			end={
				<EnvironmentSwitch
					name="volumes-environment"
					value={environment}
					onChange={setEnvironment}
				/>
			}
		>
			{!data ? (
				isError ? (
					<div className="grid justify-items-start gap-4">
						<Notice>{text.unreachable(app[environment].target.name)}</Notice>
						<Button
							size="compact"
							icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
							isLoading={isFetching}
							loadingLabel={actions.tryingAgain}
							onClick={() => void refetch()}
						>
							{actions.tryAgain}
						</Button>
					</div>
				) : (
					<SectionLoader label={text.reading} />
				)
			) : (
				<>
					{data.volumes.length === 0 ? (
						<p className="text-muted">
							{text.nothingHere(common.environments[environment].toLowerCase())}
						</p>
					) : (
						<ul className="-my-2 grid">
							{data.volumes.map(({ key, docker_name, services }) => {
								const last = lastVolumeBackup(backups, environment, key);
								const isGood = last && now - Date.parse(last.at) < OLD;
								const Icon = isGood ? CheckCircleIcon : WarningIcon;
								return (
									<li
										key={key}
										className="grid items-center gap-x-6 gap-y-1 border-line py-3 not-first:border-t @min-[40rem]:grid-cols-[minmax(0,1fr)_auto]"
									>
										<TwoLines
											note={
												<code className="font-mono text-xs [overflow-wrap:anywhere]">
													{docker_name}
												</code>
											}
										>
											<span className="font-medium">{key}</span>{' '}
											{services.length > 0 && (
												<span className="text-sm text-muted">
													{text.usedBy(services.join(', '))}
												</span>
											)}
										</TwoLines>
										<span className="flex items-center gap-2">
											<Icon
												size={16}
												aria-hidden="true"
												className={cn('shrink-0', isGood ? 'text-success' : 'text-warning')}
											/>
											{last ? (
												<span>
													{text.backedUp} <DateTime value={last.at} />,{' '}
													{formatBytes(last.size, locale)}
												</span>
											) : (
												text.never
											)}
										</span>
									</li>
								);
							})}
						</ul>
					)}
					<LeftOut mounts={data.skipped} />
				</>
			)}
		</DetailSection>
	);
}

function LastDays({ backups }: { backups: Backup[] }) {
	const { apps, locale } = useTexts();
	const text = apps.backups.chart;
	const days = backupDays(backups, 30);
	const dates = days.map(({ date }) => date);
	const room = roomByDay(backups, dates);

	const counted: Chart = {
		label: text.byDay,
		days: dates,
		parts: [
			{ label: text.saved, className: 'bg-brand', values: days.map((day) => day.succeeded) },
			{
				label: text.failed,
				className: 'border-[1.5px] border-danger',
				values: days.map(({ failed }) => failed)
			}
		],
		describe: (index) => {
			const { succeeded, failed } = days[index];
			return (
				[
					succeeded > 0 && text.savedOnes(succeeded),
					failed > 0 && apps.backups.numbers.failed(failed)
				]
					.filter(Boolean)
					.join(', ') || text.noneThatDay
			);
		}
	};
	const size = (value: number) => formatBytes(value, locale);
	const used: Chart = {
		label: text.roomByDay,
		days: dates,
		parts: [{ label: text.keptInAll, className: 'bg-brand', values: room }],
		format: size,
		describe: (index) => size(room[index])
	};

	return (
		<ChartSection
			icon={ChartBarIcon}
			title={text.title}
			switchLabel={text.show}
			views={[
				{ name: apps.backups.title, chart: counted },
				{ name: text.room, chart: used }
			]}
			loading={apps.backups.loading}
		/>
	);
}

/** A square for each day, and what the backups were made for. */
function LastWeeks({ backups }: { backups: Backup[] }) {
	const { apps, backups: words, locale } = useTexts();
	const { weeks: text, chart, numbers } = apps.backups;
	const days = backupDays(backups, 91);
	const format = new Intl.DateTimeFormat(locale, {
		day: 'numeric',
		month: 'long',
		timeZone: 'UTC'
	});
	// Each column starts on a Monday.
	const empty = (new Date(days[0].date).getUTCDay() + 6) % 7;

	return (
		<DetailSection icon={CalendarBlankIcon} title={text.title}>
			<div className="grid gap-x-12 gap-y-6 @min-[48rem]:grid-cols-[auto_minmax(0,1fr)]">
				<div>
					<div
						role="img"
						aria-label={text.label(days.filter(({ succeeded }) => succeeded > 0).length)}
						className="grid w-max grid-flow-col grid-rows-7 gap-[3px]"
					>
						{days.map(({ date, succeeded, failed }, index) => (
							<i
								key={date}
								title={`${format.format(new Date(date))}: ${
									[
										succeeded > 0 && chart.savedOnes(succeeded),
										failed > 0 && numbers.failed(failed)
									]
										.filter(Boolean)
										.join(', ') || chart.noneThatDay
								}`}
								style={index === 0 ? { gridRowStart: empty + 1 } : undefined}
								className={cn(
									'size-3.5 border border-line @max-[40rem]:size-3',
									failed > 0
										? 'border-[1.5px] border-danger'
										: succeeded > 0 && 'border-brand bg-brand'
								)}
							/>
						))}
					</div>
					<div className="mt-4 text-sm">
						<Key
							items={[
								['bg-brand', text.saved],
								['border-[1.5px] border-danger', text.oneFailed]
							]}
						/>
					</div>
				</div>
				<div>
					<h3 className="mb-2 font-medium">{text.why}</h3>
					<Shares
						items={byTrigger(backups).map(([trigger, count]) => ({
							name: words.triggers[trigger],
							value: count,
							text: count
						}))}
					/>
				</div>
			</div>
		</DetailSection>
	);
}
