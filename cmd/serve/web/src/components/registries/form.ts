import { parseAddress } from '@/lib/targets';
import type { Registry } from '@/lib/queries';
import type { Texts } from '@/lib/texts/en';
import type { Problems } from '@/lib/use-submit';

export type RegistryDraft = {
	name: string;
	url: string;
	hasSignIn: boolean;
	user: string;
	token: string;
};
export type RegistryField = 'name' | 'url' | 'user' | 'token';
type Words = Texts['registries']['problems'];

/** Without the parts that don't matter: https://ghcr.io and https://ghcr.io/ are one registry. */
const same = (url: string) => {
	const address = parseAddress(url);
	return address && address.host + address.pathname.replace(/\/$/, '');
};

/** What has to change in these fields before the server would take them. */
export function checkRegistry(
	draft: RegistryDraft,
	fields: RegistryField[],
	others: Registry[],
	words: Words,
	/** One is saved, so an empty token keeps it. */
	hasToken = false
): Problems<RegistryField> {
	const { name, url, hasSignIn, user, token } = draft;
	const found: Record<RegistryField, string | false> = {
		name: !name.trim() && words.noName,
		url:
			(!parseAddress(url) && words.badUrl) ||
			(others.some((other) => same(other.url) === same(url)) && words.knownUrl),
		user: hasSignIn && !user.trim() && words.noUser,
		token: hasSignIn && !token && !hasToken && words.noToken
	};
	return Object.fromEntries(
		fields.flatMap((field) => (found[field] ? [[field, found[field]]] : []))
	);
}

/** The same, from what the server answered. */
export function refusedRegistry(
	fields: Record<string, string>,
	words: Words
): Problems<RegistryField> {
	const found = {
		name: fields.name && words.noName,
		url: fields.url && (fields.url === 'url_already_taken' ? words.knownUrl : words.badUrl),
		user: fields['credentials.username'] && words.noUser,
		token: fields['credentials.password'] && words.noToken
	};
	return Object.fromEntries(Object.entries(found).filter(([, problem]) => problem));
}
