import { POLLING_INTERVAL_MS } from '#lib/config.ts';
import fetcher, { type FetchService, type QueryResult } from '#lib/fetcher/index.ts';
import type { Paginated } from '#lib/pagination.ts';

export type Job = {
	id: string;
	resource_id: string;
	group: string;
	message_name: string;
	message_data: string;
	queued_at: string;
	not_before: string;
	error_code?: string;
	policy: number;
	retrieved: boolean;
};

export enum JobPolicy {
	PreserveOrder = 1,
	WaitForOthersResourceID = 2,
	Cancellable = 4,
	Mergeable = 8
}

export type JobsFilters = {
	page: number;
};

export interface JobsService {
	queryAll(filters: JobsFilters): QueryResult<Paginated<Job>>;
}

type Options = {
	pollingInterval: number;
};

export class RemoteJobsService implements JobsService {
	constructor(
		private readonly _fetcher: FetchService,
		private readonly _options: Options
	) {}

	queryAll(filters: JobsFilters): QueryResult<Paginated<Job>> {
		return this._fetcher.query('/api/v1/jobs', {
			refreshInterval: this._options.pollingInterval,
			params: filters
		});
	}
}

const service: JobsService = new RemoteJobsService(fetcher, {
	pollingInterval: POLLING_INTERVAL_MS
});

export default service;
