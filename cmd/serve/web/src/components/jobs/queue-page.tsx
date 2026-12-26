'use client';

import { ListNumbersIcon } from '@phosphor-icons/react/ssr';
import { QueueYard } from '@/components/brand/yards';
import { Key } from '@/components/ui/days-chart';
import { DetailHeader, DetailSection, Numbers } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { Path } from '@/components/ui/path';
import { formatDuration } from '@/lib/dates';
import { jobsAhead, secondsBetween } from '@/lib/jobs';
import { useJobTotals } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { JOB_ICONS, useNamed, useQueue } from './queue';

export function QueuePage() {
	const { jobs: text } = useTexts();
	const { jobs, total, isPaused, now } = useQueue();
	const named = useNamed();
	const isAllHere = jobs.length >= total;
	const { data: totals } = useJobTotals(!isAllHere && !isPaused);

	const rows = jobs.map(named);
	const running = rows.filter(({ state }) => state === 'running');
	const failed = rows.filter(({ state }) => state === 'failed');
	const waiting = rows.filter(({ state }) => state === 'waiting');

	const count = {
		running: (!isAllHere && totals?.running) || running.length,
		failed: (!isAllHere && totals?.failed) || failed.length
	};
	const oldest = (row?: (typeof rows)[number]) =>
		row && text.oldest(formatDuration(secondsBetween(row.job.queued_at, now), true));
	const nextTry = Math.min(...failed.map(({ job }) => secondsBetween(now, job.not_before)));

	const next = waiting.find(({ job }) => jobsAhead(job, jobs).length === 0) ?? waiting.at(0);
	const then = waiting.find((row) => row !== next);
	const icon = (row: (typeof rows)[number]) => {
		const JobIcon = JOB_ICONS[row.kind];
		return <JobIcon size={20} weight="duotone" aria-hidden="true" />;
	};

	return (
		<>
			<DetailHeader title={text.queue}>
				<p role="status">{isPaused ? text.paused : text.live}</p>
			</DetailHeader>
			<div className="relative grid justify-items-center border-b border-line px-(--gutter) py-5">
				<QueueYard states={[...running, ...failed, ...waiting].map(({ state }) => state)} />
				<div className="mt-2">
					<Key
						items={[
							['bg-brand', text.states.running],
							['bg-(--barrier-left)', text.states.failed],
							['border border-control bg-(--slab-left)', text.states.waiting]
						]}
					/>
				</div>
				<EdgeMark />
			</div>
			<Numbers
				cells={[
					{
						value: count.running,
						label: text.numbers.running,
						note: oldest(running.at(0)) ?? text.nothing.running
					},
					{
						value: count.failed,
						label: text.numbers.failed,
						note:
							failed.length === 0
								? text.nothing.failed
								: nextTry > 0
									? text.nextTry(formatDuration(nextTry))
									: text.tryingNow
					},
					{
						value: Math.max(waiting.length, total - count.running - count.failed),
						label: text.numbers.waiting,
						note: oldest(waiting.at(0)) ?? text.nothing.waiting
					}
				]}
			/>
			{next && (
				<DetailSection icon={ListNumbersIcon} title={text.upNext}>
					<Path
						label={text.upNext}
						steps={[
							...(running[0]
								? [
										{
											icon: icon(running[0]),
											title: running[0].name,
											note: text.runningNow,
											way: 'busy' as const
										}
									]
								: []),
							{ icon: icon(next), title: next.name, note: next.about, way: 'unreachable' as const },
							...(then
								? [
										{
											icon: icon(then),
											title: then.name,
											note: text.thenThis,
											way: 'unreachable' as const
										}
									]
								: [])
						]}
					/>
				</DetailSection>
			)}
		</>
	);
}
