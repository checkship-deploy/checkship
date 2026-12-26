import { ENVIRONMENTS, TARGET_FAILED, type App, type Environment, type Target } from './queries';

export type TargetState = 'ready' | 'failed' | 'configuring' | 'deleting';

export function targetState({ state, cleanup_requested_at }: Target): TargetState {
	if (cleanup_requested_at) return 'deleting';
	if (state.status === TARGET_FAILED) return 'failed';
	return state.status === 0 ? 'configuring' : 'ready';
}

/** Where a target is, with what the server uses when nothing was chosen. Null for this machine. */
export function connection({ provider: { data } }: Target) {
	if (!data.host) return null;
	return { host: data.host, user: data.user || 'docker', port: data.port || 22 };
}

export type Use = { app: App; environments: Environment[] };

/** The applications that deploy to a target. */
export const usesOf = (apps: App[], target: string): Use[] =>
	apps.flatMap((app) => {
		const environments = ENVIRONMENTS.filter((name) => app[`${name}_target`]?.id === target);
		return environments.length > 0 ? [{ app, environments }] : [];
	});

/** An address as a URL, or null while it isn't one. */
export function parseAddress(typed: string): URL | null {
	const address = typed.trim();
	return /^https?:\/\/[^\s/?#]/i.test(address) && URL.canParse(address) ? new URL(address) : null;
}

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const PRIVATE =
	/^(10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./;

/** Where checkship itself was opened. */
export const openedAt = () => (typeof window === 'undefined' ? '' : window.location.hostname);

/**
 * A root address that works without a domain, for a server that is reached at this one.
 * sslip.io answers names that contain an IP address with that address.
 */
export function suggestAddress(server: string): string | null {
	const host = server.trim();
	if (host === 'localhost' || host.startsWith('127.')) return 'http://docker.localhost';
	return IPV4.test(host) ? `http://${host}.sslip.io` : null;
}

/** The kind of a root address that nobody has to add to a DNS. */
export function readyMade(url?: string | null): 'sslip' | 'localhost' | null {
	const host = parseAddress(url ?? '')?.hostname ?? '';
	if (host.endsWith('.sslip.io')) return 'sslip';
	return host === 'localhost' || host.endsWith('.localhost') ? 'localhost' : null;
}

/** Names that many people share: what is in front of them isn't a domain of one's own. */
const SHARED =
	/(^|\.)(trycloudflare\.com|ts\.net|duckdns\.org|loca\.lt|nip\.io|ngrok\.(io|app|dev)|ngrok-free\.(app|dev))$/;
/** Names that only a private network knows, where a name in front of them leads nowhere. */
const INTERNAL = /(^|\.)(local|lan|home|internal|localdomain|arpa)$/;
/** What domains are sold under in many countries, such as co.uk or com.au. */
const SUFFIX = /^(com?|net|org|gov|edu|ac|or|ne|go|gob)\.[a-z]{2}$/;

/**
 * The root address that goes with the one checkship is opened at: panel.example.com gives
 * example.com. Always http: checkship's own proxy can't be what serves the dashboard there, so
 * what does also brings https, as a tunnel of Cloudflare.
 */
export function addressFrom(opened: string): string | null {
	const host = opened.trim().toLowerCase().replace(/\.$/, '');
	if (host.endsWith('.sslip.io')) return `http://${host}`;
	const isName = /^([a-z\d-]+\.)+[a-z][a-z\d-]*$/.test(host) && !host.endsWith('.localhost');
	if (!isName) return suggestAddress(host);
	if (SHARED.test(host) || INTERNAL.test(host)) return null;
	const parent = host.slice(host.indexOf('.') + 1);
	return `http://${parent.includes('.') && !SUFFIX.test(parent) ? parent : host}`;
}

/**
 * A root address that fits this machine better than its own, seen from where checkship is opened:
 * its own only opens on the machine itself or in its private network, or has an IP address that
 * was replaced. Never for an address that someone chose.
 */
export function betterAddress(target: Target | undefined, opened: string): string | null {
	const host = parseAddress(target?.url ?? '')?.hostname ?? '';
	if (!target || connection(target) || isHere(opened)) return null;
	const better = addressFrom(opened);
	if (readyMade(target.url) === 'localhost') return better;
	const ip = /^((?:\d+\.){3}\d+)\.sslip\.io$/.exec(host)?.[1];
	if (!ip || !better || better === `http://${host}`) return null;
	if (IPV4.test(opened)) return PRIVATE.test(opened) ? null : better;
	return PRIVATE.test(ip) ? better : null;
}

const isHere = (host: string) =>
	host === '' || host === 'localhost' || host.endsWith('.localhost') || host.startsWith('127.');

/** What a failed setup is about, from the words of Docker. */
export function setupProblem(error?: string | null): {
	kind: 'port' | 'download' | 'other';
	port?: string;
} {
	const said = error ?? '';
	if (/port is already allocated|address already in use/.test(said)) {
		// "Bind for 0.0.0.0:80 failed" or "listen tcp4 0.0.0.0:80: bind"
		const port = /[\d\]]:(\d{1,5})(?!\d)/.exec(said)?.[1];
		if (port) return { kind: 'port', port };
	}
	if (/toomanyrequests|pull access|registry|failed to resolve reference/i.test(said)) {
		return { kind: 'download' };
	}
	return { kind: 'other' };
}

export type Draft = {
	kind: 'ssh' | 'local';
	host: string;
	user: string;
	port: string;
	key: string;
	/** Who routes the traffic to the applications. */
	proxy: 'checkship' | 'own';
	url: string;
	name: string;
};

export type TargetField = 'host' | 'user' | 'port' | 'key' | 'url' | 'name';
export type TargetProblem =
	| 'noHost'
	| 'badHost'
	| 'knownHost'
	| 'noUser'
	| 'badPort'
	| 'badKey'
	| 'badUrl'
	| 'ipUrl'
	| 'knownUrl'
	| 'noName';

/** What has to change in these fields before the server would take them. */
export function checkTarget(draft: Draft, fields: TargetField[], others: Target[]) {
	const { kind, host, user, port, key, proxy, url, name } = draft;
	const isRemote = kind === 'ssh';
	const address = parseAddress(url);
	const found: Record<TargetField, TargetProblem | false> = {
		host:
			isRemote &&
			((!host.trim() && 'noHost') ||
				(/[/@\s]/.test(host.trim()) && 'badHost') ||
				(others.some(({ provider }) => provider.data.host === host.trim()) && 'knownHost')),
		user: isRemote && !user.trim() && 'noUser',
		port: isRemote && !(/^\d+$/.test(port.trim()) && +port >= 1 && +port <= 65535) && 'badPort',
		key: isRemote && key.trim() !== '' && !key.includes('PRIVATE KEY') && 'badKey',
		url:
			proxy === 'checkship' &&
			((!address && 'badUrl') ||
				(IPV4.test(address?.hostname ?? '') && 'ipUrl') ||
				(others.some((other) => parseAddress(other.url ?? '')?.host === address?.host) &&
					'knownUrl')),
		name: !name.trim() && 'noName'
	};
	return Object.fromEntries(
		fields.flatMap((field) => (found[field] ? [[field, found[field]]] : []))
	) as Partial<Record<TargetField, TargetProblem>>;
}

const FIELDS: Record<string, TargetField> = {
	name: 'name',
	url: 'url',
	docker: 'host',
	'docker.host': 'host',
	'docker.user': 'user',
	'docker.port': 'port',
	'docker.private_key': 'key'
};
const CODES: Record<string, TargetProblem> = {
	config_already_taken: 'knownHost',
	url_already_taken: 'knownUrl'
};
const WRONG: Record<TargetField, TargetProblem> = {
	host: 'badHost',
	user: 'noUser',
	port: 'badPort',
	key: 'badKey',
	url: 'badUrl',
	name: 'noName'
};

/** The same, from what the server answered. */
export const refusedFields = (fields: Record<string, string>) =>
	Object.fromEntries(
		Object.entries(fields).flatMap(([name, code]) => {
			const field = FIELDS[name];
			return field ? [[field, CODES[code] ?? WRONG[field]]] : [];
		})
	) as Partial<Record<TargetField, TargetProblem>>;

/** How checkship connects, as the API takes it. An empty key keeps the saved one. */
export const dockerOf = ({ kind, host, user, port, key }: Draft) =>
	kind === 'local'
		? {}
		: {
				host: host.trim(),
				user: user.trim(),
				port: Number(port),
				private_key: key.trim() ? `${key.trim()}\n` : undefined
			};
