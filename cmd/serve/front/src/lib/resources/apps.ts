import fetcher, {
	type FetchOptions,
	type FetchService,
	type QueryResult
} from '#lib/fetcher/index.ts';
import { POLLING_INTERVAL_MS } from '#lib/config.ts';
import type { ByUserData } from '#lib/resources/users.ts';
import type { Deployment } from '#lib/resources/deployments.ts';

export type App = {
	id: string;
	name: string;
	cleanup_requested_at?: string;
	created_at: string;
	created_by: ByUserData;
	latest_deployments: LatestDeployments<Deployment>;
	production_target: TargetSummary;
	staging_target: TargetSummary;
};

export type LatestDeployments<T> = {
	production?: T;
	staging?: T;
};

export type TargetSummary = {
	id: string;
	name: string;
	url?: string;
};

export interface AppsService {
	fetchAll(options?: FetchOptions): Promise<App[]>;
	queryAll(): QueryResult<App[]>;
}

type Options = {
	pollingInterval: number;
};

export class RemoteAppsService implements AppsService {
	constructor(
		private readonly _fetcher: FetchService,
		private readonly _options: Options
	) {}

	queryAll(): QueryResult<App[]> {
		return this._fetcher.query('/api/v1/apps', { refreshInterval: this._options.pollingInterval });
	}

	fetchAll(options?: FetchOptions): Promise<App[]> {
		return this._fetcher.get('/api/v1/apps', options);
	}
}

const service: AppsService = new RemoteAppsService(fetcher, {
	pollingInterval: POLLING_INTERVAL_MS
});

export default service;
