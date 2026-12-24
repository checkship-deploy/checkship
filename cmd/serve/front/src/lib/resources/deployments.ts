import type { TargetStatus } from '#lib/resources/targets.ts';
import type { ByUserData } from '#lib/resources/users.ts';

export enum DeploymentStatus {
	Pending = 0,
	Running = 1,
	Failed = 2,
	Succeeded = 3
}

export type SourceData =
	| {
			discriminator: 'git';
			data: { branch: string; hash: string };
	  }
	| {
			discriminator: 'archive' | 'raw';
			data: string;
	  };

export type Entrypoint = {
	name: string;
	router: string;
	port: number;
	is_custom: boolean;
	subdomain?: string;
	url?: string;
	published_port?: number;
};

export type Service = {
	name: string;
	image: string;
	entrypoints: Entrypoint[];
	/** Custom domains the deployment was made with (seelf#5). */
	domains?: string[];
	/** Where it is served over http: custom domains first, then the default address. */
	urls?: string[];
};

export type State = {
	status: DeploymentStatus;
	error_code?: string;
	started_at?: string;
	finished_at?: string;
};

export type Environment = 'production' | 'staging';

export type TargetSummary = {
	id: string;
	name?: string;
	url?: string;
	status?: TargetStatus;
};

export type Deployment = {
	app_id: string;
	deployment_number: number;
	environment: Environment;
	target: TargetSummary;
	source: SourceData;
	state: State;
	requested_at: string;
	requested_by: ByUserData;
};
