import type { RegistryLogo } from './registry-logos';

export type RegistryKind = RegistryLogo | 'other';

/** What each one fills in, and the page where its tokens are made. */
export const REGISTRY_KINDS: Record<
	RegistryKind,
	{ name: string; short: string; url: string; user: string; tokens?: string }
> = {
	docker: {
		name: 'Docker Hub',
		short: 'Docker Hub',
		url: 'https://index.docker.io/v1/',
		user: 'acmebot',
		tokens: 'https://app.docker.com/settings/personal-access-tokens'
	},
	github: {
		name: 'GitHub Container Registry',
		short: 'GitHub',
		url: 'https://ghcr.io',
		user: 'acme-ci',
		tokens: 'https://github.com/settings/tokens/new'
	},
	gitlab: {
		name: 'GitLab Container Registry',
		short: 'GitLab',
		url: 'https://registry.gitlab.com',
		user: 'gitlab+deploy-token-1',
		tokens: 'https://docs.gitlab.com/user/project/deploy_tokens/'
	},
	quay: {
		name: 'Quay',
		short: 'Quay',
		url: 'https://quay.io',
		user: 'acme+deploy',
		tokens: 'https://docs.quay.io/glossary/robot-accounts.html'
	},
	other: { name: '', short: '', url: '', user: 'deploy' }
};

export const REGISTRY_KIND_NAMES = Object.keys(REGISTRY_KINDS) as RegistryKind[];

export const isRegistryKind = (name: string | null): name is RegistryKind =>
	name !== null && Object.hasOwn(REGISTRY_KINDS, name);

const HOSTS: Record<string, RegistryKind> = {
	'index.docker.io': 'docker',
	'docker.io': 'docker',
	'registry-1.docker.io': 'docker',
	'ghcr.io': 'github',
	'registry.gitlab.com': 'gitlab',
	'quay.io': 'quay'
};

export function registryKind(url: string): RegistryKind {
	return (URL.canParse(url) && HOSTS[new URL(url).hostname]) || 'other';
}
