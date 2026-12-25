import { POLLING_INTERVAL_MS } from '#lib/config.ts';
import fetcher, { type FetchService, type QueryResult } from '#lib/fetcher/index.ts';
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

export interface TargetsService {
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
