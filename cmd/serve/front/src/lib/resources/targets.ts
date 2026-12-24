import { POLLING_INTERVAL_MS } from '#lib/config.ts';
import fetcher, {
	type FetchOptions,
	type FetchService,
	type QueryResult
} from '#lib/fetcher/index.ts';
import type { ByUserData } from '#lib/resources/users.ts';

export enum TargetStatus {
	Configuring = 0,
	Failed = 1,
	Ready = 2
}

export type TargetState = {
	status: TargetStatus;
	error_code?: string;
	last_ready_version?: string;
};

export type ProviderConfigData = {
	kind: 'docker';
	data: {
		host?: string;
		user?: string;
		port?: number;
		private_key?: string;
	};
};

export type Target = {
	id: string;
	name: string;
	url?: string;
	provider: ProviderConfigData;
	state: TargetState;
	cleanup_requested_at?: string;
	created_at: string;
	created_by: ByUserData;
};

export type GetTargetsFilters = {
	active_only?: boolean;
};

export interface TargetsService {
	reconfigure(id: string): Promise<void>;
	fetchAll(filters?: GetTargetsFilters, options?: FetchOptions): Promise<Target[]>;
	queryAll(): QueryResult<Target[]>;
}

type Options = {
	pollingInterval: number;
};

export class RemoteTargetsService implements TargetsService {
	constructor(
		private readonly _fetcher: FetchService,
		private readonly _options: Options
	) {}

	reconfigure(id: string): Promise<void> {
		return this._fetcher.post(`/api/v1/targets/${id}/reconfigure`, undefined, {
			invalidate: [`/api/v1/targets/${id}`, '/api/v1/targets']
		});
	}

	fetchAll(filters?: GetTargetsFilters, options?: FetchOptions): Promise<Target[]> {
		return this._fetcher.get('/api/v1/targets', {
			...options,
			params: filters
		});
	}

	queryAll(): QueryResult<Target[]> {
		return this._fetcher.query('/api/v1/targets', {
			refreshInterval: this._options.pollingInterval
		});
	}
}

const service: TargetsService = new RemoteTargetsService(fetcher, {
	pollingInterval: POLLING_INTERVAL_MS
});

export default service;
