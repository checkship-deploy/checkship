'use client';

import { useParams } from 'next/navigation';
import { JobDone, JobPage } from '@/components/jobs/job-page';
import { useQueue } from '@/components/jobs/queue';

export default function OneJobPage() {
	const { id } = useParams<{ id: string }>();
	const job = useQueue().jobs.find((one) => one.id === id);
	return job ? <JobPage key={id} job={job} /> : <JobDone />;
}
