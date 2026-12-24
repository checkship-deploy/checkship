import type { ApiError } from './api';
import type { DomainsByService, Service } from './app-queries';
import { isUnder, parseHostname, type HostnameError } from './hostname';
import type { Environment } from './queries';

export type DomainProblem =
	HostnameError | 'twice' | 'tooMany' | 'ofTarget' | 'own' | 'used' | 'needsProxy';

const MOST_OF_SERVICE = 20;
const MOST = 50;

/** What can be seen without asking the server. It has the last word. */
export function domainProblem(
	typed: string,
	service: string,
	domains: DomainsByService,
	targetHost: string | undefined
): DomainProblem | undefined {
	const parsed = parseHostname(typed);
	if ('error' in parsed) return parsed.error;
	if (isUnder(parsed.value, targetHost)) return 'ofTarget';
	const all = Object.values(domains).flat();
	if (all.includes(parsed.value)) return 'twice';
	const isFull = (domains[service]?.length ?? 0) >= MOST_OF_SERVICE || all.length >= MOST;
	return isFull ? 'tooMany' : undefined;
}

const CODES: Record<string, DomainProblem> = {
	invalid_hostname: 'invalid',
	domain_already_used: 'used',
	domain_reserved_by_target: 'ofTarget',
	domain_reserved: 'own',
	domain_duplicated: 'twice',
	too_many_domains: 'tooMany',
	custom_domains_need_automatic_proxy: 'needsProxy'
};

/** `app` is the application that has the domain already. */
export type Refusal = { problem: DomainProblem; app?: string };

/**
 * What the server refused, by domain. What isn't about one domain has no name. It answers with
 * the place of each: `production.domains.<service>.<index>`.
 */
export function refusedDomains(
	{ fields, detail }: Pick<ApiError, 'fields' | 'detail'>,
	environment: Environment,
	sent: DomainsByService
): Record<string, Refusal> {
	const prefix = `${environment}.domains`;
	const found: Record<string, Refusal> = {};
	for (const [field, code] of Object.entries(fields)) {
		if (!field.startsWith(prefix)) continue;
		const place = field.slice(prefix.length + 1);
		// The name of a service can have dots itself.
		const dot = place.lastIndexOf('.');
		const hostname = sent[place.slice(0, dot)]?.[Number(place.slice(dot + 1))] ?? '';
		const { app } = (detail[field] as { detail?: { app?: string } }).detail ?? {};
		found[hostname] = { problem: CODES[code] ?? 'invalid', app };
	}
	return found;
}

export type ServiceProblem = 'noService' | 'badService' | 'listed';

export function serviceProblem(name: string, listed: string[]): ServiceProblem | undefined {
	if (!name) return 'noService';
	if (!/^[a-zA-Z0-9][\w.-]*$/.test(name)) return 'badService';
	return listed.includes(name) ? 'listed' : undefined;
}

/** Without the services that have none. */
export const filled = (domains: DomainsByService): DomainsByService =>
	Object.fromEntries(Object.entries(domains).filter(([, names]) => names.length > 0));

/** The port of a web service, and the address checkship gave it. */
export function webAddress({ urls, entrypoints }: Service) {
	const entry = entrypoints.find(({ router, is_custom }) => router === 'http' && !is_custom);
	const url = urls?.at(-1) ?? entry?.url;
	return { port: entry?.port, host: url && new URL(url).hostname };
}
