'use client';

import { StackIcon } from '@phosphor-icons/react/ssr';
import { AllRow, ListRow } from '@/components/layout/panes';
import { Button } from '@/components/ui/button';
import { formatDuration } from '@/lib/dates';
import { secondsBetween } from '@/lib/jobs';
import { useTexts } from '@/lib/texts';
import { JOB_ICONS, useNamed, useQueue } from './queue';

const GROUPS = ['running', 'failed', 'waiting'] as const;

export function JobList({ isLoading, onMore }: { isLoading: boolean; onMore: () => void }) {
	const { jobs: text } = useTexts();
	const { jobs, total, now } = useQueue();
	const named = useNamed();
	const rows = jobs.map(named);
	const left = total - jobs.length;

	return (
		<nav aria-label={text.title}>
			<AllRow
				href="/jobs/"
				icon={<StackIcon size={20} aria-hidden="true" />}
				title={text.queue}
				note={text.count(total)}
			/>
			{GROUPS.map((group) => {
				const members = rows.filter(({ state }) => state === group);
				return (
					members.length > 0 && (
						<section key={group} aria-labelledby={`jobs-${group}`}>
							<h3
								id={`jobs-${group}`}
								className="flex justify-between border-b border-line px-(--gutter) pt-4 pb-2 text-sm text-muted"
							>
								{text.states[group]}
								<span className="tabular-nums">{members.length}</span>
							</h3>
							{members.map(({ job, kind, name, about }) => {
								const JobIcon = JOB_ICONS[kind];
								const wait = secondsBetween(now, job.not_before);
								return (
									<ListRow
										key={job.id}
										href={`/jobs/${job.id}/`}
										icon={<JobIcon size={20} weight="duotone" aria-hidden="true" />}
										title={name}
										note={about}
										end={
											<span className="text-sm text-muted tabular-nums">
												{group !== 'failed'
													? formatDuration(secondsBetween(job.queued_at, now), true)
													: wait > 0
														? formatDuration(wait)
														: text.now}
											</span>
										}
									/>
								);
							})}
						</section>
					)
				);
			})}
			{left > 0 && (
				<div className="p-(--gutter)">
					<Button
						size="compact"
						isLoading={isLoading}
						loadingLabel={text.loadingMore}
						onClick={onMore}
					>
						{text.more(Math.min(10, left))}
					</Button>
				</div>
			)}
		</nav>
	);
}
