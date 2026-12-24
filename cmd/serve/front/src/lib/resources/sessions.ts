import fetcher, { type FetchOptions, type FetchService } from '#lib/fetcher/index.ts';
import type { Profile } from '#lib/resources/users.ts';

export interface SessionsService {
	getCurrent(options?: FetchOptions): Promise<Profile>;
	delete(): Promise<void>;
}

export class RemoteSessionsService implements SessionsService {
	constructor(private readonly _fetcher: FetchService) {}

	getCurrent(options?: FetchOptions): Promise<Profile> {
		return this._fetcher.get('/api/v1/profile', options);
	}

	delete(): Promise<void> {
		return this._fetcher.delete('/api/v1/session');
	}
}

const service: SessionsService = new RemoteSessionsService(fetcher);

export default service;
