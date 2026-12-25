'use client';

import {
	ArrowUpRightIcon,
	HardDriveIcon,
	ListMagnifyingGlassIcon
} from '@phosphor-icons/react/ssr';
import { Numbers } from '@/components/layout/detail';
import { HOLLOW, Shares } from '@/components/overview/breakdown';
import { DayRows } from '@/components/overview/day-by-day';
import { inPercent, useCompare } from '@/components/overview/numbers';
import { Block, Changing, Pair } from '@/components/overview/parts';
import { usePercent } from '@/components/targets/facts';
import type { Backup } from '@/lib/app-queries';
import { byTrigger, periodOf, roomByApp } from '@/lib/backups';
import { formatDuration } from '@/lib/dates';
import type { Range } from '@/lib/overview';
import { useTexts } from '@/lib/texts';
import { useSize } from './parts';

/** The numbers, the days and the shares of the last days. */
export function BackupsPeriod({ backups, range }: { backups: Backup[]; range: Range }) {
	const period = periodOf(backups, range);
	return (
		<>
			<PeriodNumbers period={period} range={range} />
			<Days period={period} />
			<Pair>
				<Room backups={backups} />
				<Why backups={period.current.list} />
			</Pair>
		</>
	);
}

type PeriodProps = { period: ReturnType<typeof periodOf> };

function PeriodNumbers({ period, range }: PeriodProps & { range: Range }) {
	const { backups, overview } = useTexts();
	const { period: text } = backups;
	const words = overview.numbers;
	const compare = useCompare();
	const percent = usePercent();
	const size = useSize();
	const { current, previous, stored, here } = period;
	const hadAny = previous.count > 0;
	const total = (index: number) => (stored.at(index) ?? 0) + (here.at(index) ?? 0);
	const grew = total(-1) - total(0);
	return (
		<Numbers
			// Other days have other numbers: they did not change.
			key={range}
			cells={[
				{
					value: <Changing>{current.count}</Changing>,
					label: text.backups(current.count),
					note: compare(current.count, hadAny ? previous.count : null, String, {
						up: words.more,
						down: words.fewer
					})
				},
				{
					value: <Changing>{current.rate === null ? text.none : percent(current.rate)}</Changing>,
					label: text.worked,
					note: compare(inPercent(current.rate), inPercent(previous.rate), words.points, {
						up: words.higher,
						down: words.lower
					})
				},
				{
					value: (
						<Changing>
							{current.seconds === undefined ? text.none : formatDuration(current.seconds)}
						</Changing>
					),
					label: text.usual,
					note: compare(current.seconds ?? null, previous.seconds ?? null, formatDuration, {
						up: words.slower,
						down: words.faster
					})
				},
				{
					value: <Changing>{size(total(-1))}</Changing>,
					label: text.room,
					note:
						grew > 0 ? (
							<span className="flex gap-1.5">
								<ArrowUpRightIcon size={14} aria-hidden="true" className="mt-[3px] shrink-0" />
								<span>{text.grew(size(grew), range)}</span>
							</span>
						) : (
							text.same
						)
				}
			]}
		/>
	);
}

function Days({ period }: PeriodProps) {
	const { period: text, count } = useTexts().backups;
	const size = useSize();
	const { days, succeeded, failed, stored, here } = period;
	return (
		<DayRows
			title={text.days}
			rows={[
				{
					name: text.runs,
					chart: {
						label: text.runs,
						days,
						parts: [
							{ label: text.succeeded, className: 'bg-brand', values: succeeded },
							{ label: text.failed, className: HOLLOW, values: failed }
						],
						describe: String
					}
				},
				{
					name: text.space,
					chart: {
						label: text.space,
						days,
						parts: [
							{ label: text.stored, className: 'bg-brand', values: stored },
							{ label: text.here, className: 'bg-brand/40', values: here }
						].filter(({ values }, index) => index === 1 || values.some(Boolean)),
						format: size,
						describe: String
					}
				}
			]}
			describe={(index) => {
				const all = succeeded[index] + failed[index];
				return [
					all > 0 ? count(all) : text.noneThatDay,
					failed[index] > 0 && text.failedOnes(failed[index]),
					stored[index] > 0 && text.inStorage(size(stored[index])),
					text.onServer(size(here[index]))
				]
					.filter(Boolean)
					.join(', ');
			}}
		/>
	);
}

function Room({ backups }: { backups: Backup[] }) {
	const text = useTexts().backups;
	const size = useSize();
	const { total, rows, others } = roomByApp(backups);
	const row = (key: string, name: React.ReactNode, count: number, room: number) => ({
		key,
		name,
		note: text.count(count),
		count: room,
		parts: [{ count: room, className: 'bg-brand' }]
	});
	return (
		<Block icon={HardDriveIcon} title={text.size.title}>
			<Shares
				all={total}
				format={size}
				rows={[
					...rows.map(({ app, count, size }) => row(app.id, <AppName app={app} />, count, size)),
					...(others
						? [row('others', text.size.others(others.apps), others.count, others.size)]
						: [])
				]}
			/>
		</Block>
	);
}

export function AppName({ app }: { app: Backup['app'] }) {
	const { deleted } = useTexts().backups;
	return (
		<>
			{app.name} {app.deleted && <span className="font-normal text-muted">{deleted}</span>}
		</>
	);
}

function Why({ backups }: { backups: Backup[] }) {
	const { why: text, triggers, triggerNotes } = useTexts().backups;
	return (
		<Block icon={ListMagnifyingGlassIcon} title={text.title}>
			{backups.length > 0 ? (
				<Shares
					all={backups.length}
					rows={byTrigger(backups).map(([trigger, count]) => ({
						key: trigger,
						name: triggers[trigger],
						note: triggerNotes[trigger],
						count,
						parts: [{ count, className: 'bg-brand' }]
					}))}
				/>
			) : (
				<p className="text-muted">{text.none}</p>
			)}
		</Block>
	);
}
