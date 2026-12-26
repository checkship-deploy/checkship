import { describe, expect, it } from 'vitest';
import type { BackupStorage } from './queries';
import {
	checkStorage,
	externalOf,
	isOtherPlace,
	PROVIDERS,
	providerOf,
	testStop,
	withEndpoint,
	withProvider,
	type StorageDraft
} from './storage';

const draft: StorageDraft = {
	mode: 'external',
	target: '',
	provider: 'garage',
	endpoint: 'garage.example.com:3900',
	bucket: 'copies',
	region: 'garage',
	accessKey: 'key',
	secretKey: '',
	prefix: '',
	useSsl: true,
	pathStyle: true
};
const saved = {
	mode: 'external',
	endpoint: 'garage.example.com:3900',
	bucket: 'copies',
	region: 'garage',
	prefix: ''
} as BackupStorage;

describe('providerOf', () => {
	it('knows a provider by its address', () => {
		for (const { id, endpoint, region } of PROVIDERS.filter(({ id }) => id !== 'rustfs')) {
			expect(providerOf({ endpoint, region }).id).toBe(id);
		}
	});

	it('is another one when the address says nothing', () => {
		expect(providerOf({ endpoint: 's3.example.com', region: 'eu' }).id).toBe('other');
		expect(providerOf({ endpoint: 'amazonaws.com.example.net', region: '' }).id).toBe('other');
	});
});

describe('withProvider', () => {
	it('takes the settings of the new one', () => {
		expect(withProvider(draft, 'aws')).toMatchObject({
			provider: 'aws',
			region: 'eu-central-1',
			pathStyle: false,
			endpoint: draft.endpoint
		});
	});

	it('keeps a region that was typed', () => {
		expect(withProvider({ ...draft, region: 'paris' }, 'aws').region).toBe('paris');
	});
});

describe('withEndpoint', () => {
	it('takes the host and the protocol of a pasted URL', () => {
		expect(withEndpoint(draft, ' http://rustfs.example.com:9000/copies ')).toMatchObject({
			endpoint: 'rustfs.example.com:9000',
			useSsl: false
		});
		expect(withEndpoint({ ...draft, useSsl: false }, 'HTTPS://s3.example.com')).toMatchObject({
			endpoint: 's3.example.com',
			useSsl: true
		});
	});

	it('leaves the rest as it is typed', () => {
		for (const endpoint of ['s3.example.com:9000', 'http:/', 's3.example.com/'])
			expect(withEndpoint(draft, endpoint)).toEqual({ ...draft, endpoint });
	});
});

describe('checkStorage', () => {
	it('needs a secret only when none is saved', () => {
		expect(checkStorage(draft, true)).toEqual({});
		expect(checkStorage(draft, false)).toEqual({ secretKey: 'needed' });
	});

	it('refuses an address with a protocol or a path', () => {
		for (const endpoint of ['https://s3.example.com', 's3.example.com/copies']) {
			expect(checkStorage({ ...draft, endpoint }, true)).toEqual({ endpoint: 'noProtocol' });
		}
	});

	it('asks only for what the choice needs', () => {
		const empty = { ...draft, endpoint: '', bucket: '', accessKey: '' };
		expect(checkStorage({ ...empty, mode: 'local' }, false)).toEqual({});
		expect(checkStorage({ ...empty, mode: 'builtin' }, false)).toEqual({ target: 'needed' });
		expect(checkStorage(empty, true)).toEqual({
			endpoint: 'needed',
			bucket: 'needed',
			accessKey: 'needed'
		});
	});
});

describe('isOtherPlace', () => {
	it('is the same with another key, or with slashes around the folder', () => {
		expect(isOtherPlace({ ...draft, accessKey: 'other', prefix: '/' }, saved)).toBe(false);
	});

	it('is another one with another bucket, folder or mode', () => {
		expect(isOtherPlace({ ...draft, bucket: 'other' }, saved)).toBe(true);
		expect(isOtherPlace({ ...draft, prefix: 'a' }, saved)).toBe(true);
		expect(isOtherPlace({ ...draft, mode: 'local' }, saved)).toBe(true);
	});

	it('is another one on another target', () => {
		const builtin = { mode: 'builtin', target_id: 'one' } as BackupStorage;
		expect(isOtherPlace({ ...draft, mode: 'builtin', target: 'one' }, builtin)).toBe(false);
		expect(isOtherPlace({ ...draft, mode: 'builtin', target: 'two' }, builtin)).toBe(true);
	});
});

it('sends no spaces around what was typed, but the secret as it is', () => {
	expect(externalOf({ ...draft, bucket: ' copies ', secretKey: ' s ' })).toMatchObject({
		bucket: 'copies',
		secret_key: ' s '
	});
});

it('says where a test stopped', () => {
	expect(testStop('storage_bucket_refused')).toBe(2);
	expect(testStop('invalid_url')).toBeUndefined();
});
