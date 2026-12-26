/**
 * Custom domains in the dashboard (seelf#5): the same hostname rules as the server
 * (internal/deployment/domain/hostname.go), so mistakes show while typing; the server stays the
 * authority. Also what a domain's check means for the person, and the DNS record to create.
 */
import type { DomainsCheck, DomainStatus } from '@/lib/app-queries';

export type HostnameError = 'required' | 'notAName' | 'wildcard' | 'ip' | 'invalid';

const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;

/** Normalizes a typed hostname (trimmed, lower case, punycode) or says what is wrong with it. */
export function parseHostname(raw: string): { value: string } | { error: HostnameError } {
	const value = raw.trim().toLowerCase().replace(/\.$/, '');

	if (!value) return { error: 'required' };
	if (/^[a-z][a-z0-9+.-]*:\/\//.test(value) || /[/:?#@]/.test(value)) return { error: 'notAName' };
	if (value.includes('*')) return { error: 'wildcard' };
	if (/^[0-9.]+$/.test(value) || value.includes('[')) return { error: 'ip' };

	let ascii: string;
	try {
		// The URL parser converts internationalized names to their ASCII (punycode) form.
		ascii = new URL(`http://${value}`).hostname;
	} catch {
		return { error: 'invalid' };
	}

	const labels = ascii.split('.');
	if (
		ascii.length > 253 ||
		labels.length < 2 ||
		!labels.every((label) => LABEL.test(label)) ||
		/^[0-9]+$/.test(labels[labels.length - 1])
	) {
		return { error: 'invalid' };
	}

	return { value: ascii };
}

/** Whether a hostname is a given host or one of its subdomains. */
export function isUnder(hostname: string, host: string | undefined): boolean {
	if (!host) return false;
	const base = host.toLowerCase().replace(/\.$/, '');
	return hostname === base || hostname.endsWith(`.${base}`);
}

/** The internationalized form of a punycode hostname, for display (the same when plain ASCII). */
export function unicodeOf(hostname: string): string {
	if (!hostname.split('.').some((label) => label.startsWith('xn--'))) return hostname;
	try {
		return new URL(`http://${hostname}`).hostname === hostname
			? decodePunycode(hostname)
			: hostname;
	} catch {
		return hostname;
	}
}

// Minimal RFC 3492 decoder for display only (no encoding needed: URL does that).
function decodePunycode(hostname: string): string {
	return hostname
		.split('.')
		.map((label) => (label.startsWith('xn--') ? decodeLabel(label.slice(4)) : label))
		.join('.');
}

function decodeLabel(input: string): string {
	const base = 36,
		tMin = 1,
		tMax = 26,
		skew = 38,
		damp = 700;
	let n = 128,
		i = 0,
		bias = 72;
	const output: number[] = [];
	const basic = input.lastIndexOf('-');
	for (let j = 0; j < Math.max(basic, 0); j++) output.push(input.charCodeAt(j));
	const adapt = (delta: number, points: number, first: boolean) => {
		delta = first ? Math.floor(delta / damp) : delta >> 1;
		delta += Math.floor(delta / points);
		let k = 0;
		while (delta > ((base - tMin) * tMax) >> 1) {
			delta = Math.floor(delta / (base - tMin));
			k += base;
		}
		return k + Math.floor(((base - tMin + 1) * delta) / (delta + skew));
	};
	for (let index = basic > 0 ? basic + 1 : 0; index < input.length;) {
		const oldI = i;
		for (let w = 1, k = base; ; k += base) {
			const c = input.charCodeAt(index++);
			const digit = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base;
			i += digit * w;
			const t = k <= bias ? tMin : k >= bias + tMax ? tMax : k - bias;
			if (digit < t) break;
			w *= base - t;
		}
		bias = adapt(i - oldI, output.length + 1, oldI === 0);
		n += Math.floor(i / (output.length + 1));
		i %= output.length + 1;
		output.splice(i++, 0, n);
	}
	return String.fromCodePoint(...output);
}

export type ChipTone = 'success' | 'warning' | 'danger' | 'muted';

/** Every state a domain can be in, from new to working. */
export const STATES = [
	{ key: 'unchecked', tone: 'muted' },
	{ key: 'points_here', tone: 'success' },
	{ key: 'certificate_ok', tone: 'success' },
	{ key: 'behind_cloudflare', tone: 'success' },
	{ key: 'no_record', tone: 'warning' },
	{ key: 'points_elsewhere', tone: 'danger' },
	{ key: 'points_partly', tone: 'danger' },
	{ key: 'unknown', tone: 'warning' },
	{ key: 'default_certificate', tone: 'muted' },
	{ key: 'certificate_expiring', tone: 'warning' },
	{ key: 'caa_blocks', tone: 'danger' },
	{ key: 'caa_account', tone: 'warning' },
	{ key: 'port_closed', tone: 'danger' },
	{ key: 'unreachable', tone: 'danger' },
	{ key: 'cloudflare_unreachable', tone: 'danger' }
] as const satisfies { key: string; tone: ChipTone }[];

export type DomainState = (typeof STATES)[number];

/** What a check says about a domain: its DNS first, then its certificate. */
export function domainStates(status: DomainStatus | undefined, https: boolean): DomainState[] {
	const keys: DomainState['key'][] = [];
	const certificate = https ? status?.certificate : undefined;
	const isValid = certificate === 'certificate_ok' || certificate === 'certificate_expiring';

	if (!status) keys.push('unchecked');
	else if (status.edge === 'unreachable') keys.push('cloudflare_unreachable');
	// A certificate of Let's Encrypt already says that the name leads here.
	else if (status.dns !== 'points_here' || !isValid) keys.push(status.dns);

	if (status?.caa === 'caa_blocks') keys.push('caa_blocks');
	else if (https && status?.caa_account && !isValid) keys.push('caa_account');
	if (status?.http_port === 'closed') keys.push('port_closed');
	// Nobody asked for a certificate yet when the name isn't saved.
	if (certificate && (certificate !== 'default_certificate' || status?.service)) {
		keys.push(certificate);
	}

	return keys.flatMap((key) => STATES.find((state) => state.key === key) ?? []);
}

/** Nothing about these domains is expected to change by itself or by what the person does next. */
export const isSettled = ({ domains, https }: DomainsCheck) =>
	domains.every(
		(status) =>
			!status.propagating && domainStates(status, https).every(({ tone }) => tone === 'success')
	);

/** States in which Let's Encrypt would refuse a certificate. */
const NOT_READY: DomainState['key'][] = [
	'no_record',
	'points_elsewhere',
	'points_partly',
	'caa_blocks',
	'port_closed'
];

/** The new names for which saving now would waste a try at Let's Encrypt. */
export const notReady = ({ domains, https }: DomainsCheck) =>
	domains
		.filter(
			(status) =>
				https &&
				!status.service &&
				domainStates(status, https).some(({ key }) => NOT_READY.includes(key))
		)
		.map(({ hostname }) => hostname);

export type DnsRecord = { hostname: string; type: 'CNAME' | 'A' | 'AAAA'; value: string };

/**
 * The records to create for a domain: a CNAME to the default address of the service, or, for a bare
 * domain, which can't have a CNAME, the addresses of the target. Without any known address the value
 * is empty. A bare domain is guessed as two labels (example.com).
 */
export function recordsFor(
	hostname: string,
	defaultHost: string,
	addresses: string[]
): DnsRecord[] {
	if (hostname.split('.').length > 2) return [{ hostname, type: 'CNAME', value: defaultHost }];
	if (addresses.length === 0) return [{ hostname, type: 'A', value: '' }];
	return addresses.map((value) => ({
		hostname,
		type: value.includes(':') ? 'AAAA' : 'A',
		value
	}));
}
