'use client';

import { PauseIcon, PlayIcon } from '@phosphor-icons/react/ssr';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { JobList } from '@/components/jobs/job-list';
import { QueueContext, useNamed } from '@/components/jobs/queue';
import { Crumbs } from '@/components/layout/crumbs';
import { DetailLoader } from '@/components/layout/detail';
import { ListLoader, Panes } from '@/components/layout/panes';
import { AppShell } from '@/components/shell/app-shell';
import { EmptyState } from '@/components/states/empty-state';
import { LoadFailed } from '@/components/states/problems';
import { Button } from '@/components/ui/button';
import { useJobs } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useNow } from '@/lib/use-now';

export default function JobsLayout({ children }: LayoutProps<'/jobs'>) {
	const { jobs: text } = useTexts();
	const { id } = useParams<{ id?: string }>();
	const [isPaused, setIsPaused] = useState(false);
	const queue = useJobs(isPaused);
	const { data, isError, isFetching, refetch, hasNextPage, isFetchingNextPage, fetchNextPage } =
		queue;
	const now = useNow(!isPaused);
	const named = useNamed();
	const job = data?.jobs.find((one) => one.id === id);
	const isSearching = Boolean(id && data && !job && hasNextPage);

	// The job of this address can be further down the queue.
	useEffect(() => {
		if (isSearching && !isFetchingNextPage && !isError) fetchNextPage();
	}, [isSearching, isFetchingNextPage, isError, fetchNextPage]);

	const here = job ? named(job).name : id && data && !isSearching ? text.doneShort : undefined;

	const content = () => {
		if (!data && isError) {
			return <LoadFailed title={text.failed} isRetrying={isFetching} onRetry={refetch} />;
		}
		if (data?.total === 0 && !id) {
			return (
				<EmptyState
					scene="notFound"
					title={text.empty}
					description={<span role="status">{text.emptyReason}</span>}
				/>
			);
		}
		return (
			<Panes
				title={text.title}
				isDeep={Boolean(id)}
				action={
					<Button
						size="compact"
						icon={
							isPaused ? (
								<PlayIcon size={16} aria-hidden="true" />
							) : (
								<PauseIcon size={16} aria-hidden="true" />
							)
						}
						onClick={() => setIsPaused(!isPaused)}
					>
						{isPaused ? text.resume : text.pause}
					</Button>
				}
				list={
					data ? (
						<JobList isLoading={isFetchingNextPage} onMore={fetchNextPage} />
					) : (
						<ListLoader label={text.loading} />
					)
				}
			>
				{data && !isSearching ? children : <DetailLoader />}
			</Panes>
		);
	};

	return (
		<AppShell crumb={<Crumbs href="/jobs/" list={text.title} here={here} />}>
			<title>{`checkship - ${here ?? text.title}`}</title>
			<QueueContext value={{ jobs: data?.jobs ?? [], total: data?.total ?? 0, isPaused, now }}>
				{content()}
			</QueueContext>
		</AppShell>
	);
}
