import type { BackupStorage, StorageMode } from './queries';

type Provider = {
	id: string;
	/** Nothing for one we don't know. */
	name?: string;
	/** Examples, for the fields. */
	endpoint: string;
	region: string;
	pathStyle: boolean;
	is: (endpoint: string, region: string) => boolean;
};

/** S3 storages people use, with what each of them wants. The first ones are not on your servers. */
export const PROVIDERS: Provider[] = [
	{
		id: 'aws',
		name: 'AWS S3',
		endpoint: 's3.eu-central-1.amazonaws.com',
		region: 'eu-central-1',
		pathStyle: false,
		is: (endpoint) => endpoint.endsWith('.amazonaws.com')
	},
	{
		id: 'r2',
		name: 'Cloudflare R2',
		endpoint: 'ACCOUNT.r2.cloudflarestorage.com',
		region: 'auto',
		pathStyle: true,
		is: (endpoint) => endpoint.endsWith('.r2.cloudflarestorage.com')
	},
	{
		id: 'b2',
		name: 'Backblaze B2',
		endpoint: 's3.eu-central-003.backblazeb2.com',
		region: 'eu-central-003',
		pathStyle: true,
		is: (endpoint) => endpoint.endsWith('.backblazeb2.com')
	},
	{
		id: 'garage',
		name: 'Garage',
		endpoint: 'garage.example.com:3900',
		region: 'garage',
		pathStyle: true,
		is: (_, region) => region === 'garage'
	},
	{
		id: 'seaweedfs',
		name: 'SeaweedFS',
		endpoint: 'seaweedfs.example.com:8333',
		region: 'us-east-1',
		pathStyle: true,
		is: (endpoint) => endpoint.endsWith(':8333')
	},
	{
		id: 'rustfs',
		name: 'RustFS',
		endpoint: 'rustfs.example.com:9000',
		region: 'us-east-1',
		pathStyle: true,
		is: () => false
	},
	{
		id: 'ceph',
		name: 'Ceph RGW',
		endpoint: 'rgw.example.com:7480',
		region: 'default',
		pathStyle: true,
		is: (endpoint) => endpoint.endsWith(':7480')
	},
	{
		id: 'other',
		endpoint: 's3.example.com',
		region: 'us-east-1',
		pathStyle: true,
		is: () => true
	}
];

/** The one an address belongs to, as far as the address says it. */
export const providerOf = ({ endpoint, region }: Pick<BackupStorage, 'endpoint' | 'region'>) =>
	PROVIDERS.find(({ is }) => is(endpoint.toLowerCase(), region))!;

export type StorageDraft = {
	mode: StorageMode;
	target: string;
	provider: string;
	endpoint: string;
	bucket: string;
	region: string;
	accessKey: string;
	/** Empty keeps the one that is saved. */
	secretKey: string;
	prefix: string;
	useSsl: boolean;
	pathStyle: boolean;
};

/** Another provider wants other settings. What someone typed stays. */
export function withProvider(draft: StorageDraft, id: string): StorageDraft {
	const [before, now] = [draft.provider, id].map((id) => PROVIDERS.find((one) => one.id === id)!);
	const isTyped = draft.region !== '' && draft.region !== before.region;
	return {
		...draft,
		provider: id,
		region: isTyped ? draft.region : now.region,
		pathStyle: now.pathStyle
	};
}

/** An address, as typed or pasted. The start of a URL says whether it is HTTPS, its path is not used. */
export function withEndpoint(draft: StorageDraft, typed: string): StorageDraft {
	const url = /^\s*(https?):\/\/([^/]*)/i.exec(typed);
	if (!url) return { ...draft, endpoint: typed };
	return { ...draft, endpoint: url[2].trim(), useSsl: url[1].toLowerCase() === 'https' };
}

export type StorageField = 'endpoint' | 'bucket' | 'accessKey' | 'secretKey' | 'target';

/** What the server would refuse without asking the storage. */
export function checkStorage(draft: StorageDraft, hasSecret: boolean) {
	const problems: Partial<Record<StorageField, 'needed' | 'noProtocol'>> = {};
	if (draft.mode === 'builtin' && !draft.target) problems.target = 'needed';
	if (draft.mode !== 'external') return problems;
	const needed: StorageField[] = ['endpoint', 'bucket', 'accessKey'];
	if (!hasSecret) needed.push('secretKey');
	for (const field of needed) if (!draft[field].trim()) problems[field] = 'needed';
	if (/^[a-z]+:\/\/|\//i.test(draft.endpoint.trim())) problems.endpoint = 'noProtocol';
	return problems;
}

/** In the names of the API. */
export const externalOf = (draft: StorageDraft) => ({
	endpoint: draft.endpoint.trim(),
	region: draft.region.trim(),
	bucket: draft.bucket.trim(),
	prefix: draft.prefix.trim(),
	access_key: draft.accessKey.trim(),
	secret_key: draft.secretKey,
	use_ssl: draft.useSsl,
	path_style: draft.pathStyle
});

/** The four things a test does, and at which of them a code of the server means that it stopped. */
export const TEST_STEPS = ['answers', 'signsIn', 'bucket', 'files'] as const;
const STOPS: Record<string, number> = {
	storage_unreachable: 0,
	storage_certificate_invalid: 0,
	storage_credentials_refused: 1,
	storage_bucket_refused: 2,
	storage_read_write_failed: 3,
	storage_copy_incomplete: 3
};
/** Nothing when it is not about a test. */
export const testStop = (code: string): number | undefined => STOPS[code];

/** Whether the copies have to move: the place is another one, not only its key. */
export function isOtherPlace(draft: StorageDraft, storage: BackupStorage): boolean {
	if (draft.mode !== storage.mode) return true;
	if (draft.mode === 'builtin') return draft.target !== storage.target_id;
	if (draft.mode === 'local') return false;
	const { endpoint, bucket, prefix } = externalOf(draft);
	const slashless = (value: string) => value.replace(/^\/+|\/+$/g, '');
	return (
		endpoint !== storage.endpoint ||
		bucket !== storage.bucket ||
		slashless(prefix) !== slashless(storage.prefix)
	);
}
