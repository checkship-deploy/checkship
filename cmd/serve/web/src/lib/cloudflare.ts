import type { Cloudflare } from './queries';

/**
 * Connect Cloudflare: the link to Cloudflare's token page with the permissions
 * checkship needs already chosen, so the person only clicks "Continue to summary" and "Create
 * Token" there. The token never leaves their browser until they paste it into checkship.
 */

/** The permissions, in Cloudflare's own words, and why each one is needed. */
export const CLOUDFLARE_PERMISSIONS = [
	{ key: 'zone', type: 'read', label: 'Zone: Read' },
	{ key: 'dns', type: 'edit', label: 'DNS: Edit' },
	{ key: 'argotunnel', type: 'edit', label: 'Cloudflare Tunnel: Edit' }
] as const;

export const TOKEN_PAGE = 'https://dash.cloudflare.com/profile/api-tokens';

/** Cloudflare's token page, pre-filled: the permissions, every zone of every account, a name. */
export function cloudflareTokenLink(name: string): string {
	const params = [
		[
			'permissionGroupKeys',
			JSON.stringify(CLOUDFLARE_PERMISSIONS.map(({ key, type }) => ({ key, type })))
		],
		['accountId', '*'],
		['zoneId', 'all'],
		['name', name]
	];
	return `${TOKEN_PAGE}?${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;
}

/** What a token looks like (the server checks the same): refused before anything is sent. */
export function looksLikeCloudflareToken(value: string): boolean {
	return /^[A-Za-z0-9_.-]{32,128}$/.test(value.trim());
}

/** How visitors reach a target. */
export type CloudflareWay = 'tunnel' | 'dns';
type Task = 'tunnel' | 'routes' | 'records' | 'connector' | 'cleanup';

export type CloudflareConflict = {
	hostname: string;
	/** The record that is there. Empty when there is none. */
	type: string;
	content: string;
	zone: string;
	/** `record`: one of someone else is in the way. `dns_edit`: the token can't write records. */
	reason: 'record' | 'dns_edit';
	/** What to put there, as the form of Cloudflare asks for it. */
	want: { type: string; name: string; content: string; proxied: boolean };
};

export type CloudflareSetup = {
	tasks: { key: Task; detail: string }[];
	conflicts: CloudflareConflict[];
	/** Domains that aren't in the account of the token. */
	outside: string[];
	status: Cloudflare;
};

/** The way of last time, else the one that fits: a public server doesn't need a tunnel. */
export const defaultWay = (cloudflare: Cloudflare | undefined, isPublic: boolean): CloudflareWay =>
	cloudflare?.mode ?? (isPublic || !cloudflare?.tunnel_allowed ? 'dns' : 'tunnel');

/** What is done for a way, in order. */
export const tasksOf = (way: CloudflareWay): Task[] =>
	way === 'dns' ? ['records', 'cleanup'] : ['tunnel', 'routes', 'records', 'connector', 'cleanup'];

/** The first domain whose record is in place. */
export const liveDomain = ({ tasks, status }: CloudflareSetup): string | undefined =>
	tasks.find(({ key }) => key === 'records')?.detail.split(', ')[0] || status.records[0]?.hostname;
