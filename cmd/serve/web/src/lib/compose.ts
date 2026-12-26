/**
 * Light checks on a compose file before it is deployed (the Compose file tab and the template
 * drawer). The dashboard ships no YAML parser: these catch what stops a file before checkship's own
 * reading (compose-go, in the deployment), which reports anything deeper in the deployment log.
 */

export type ComposeProblem = 'empty' | 'tabs' | 'noServices';

/** What is wrong with a compose file, in the order a person would fix it. */
export function composeProblem(compose: string): ComposeProblem | undefined {
	if (!compose.trim()) return 'empty';
	// YAML forbids tabs for indentation: a line starting with one is never valid there.
	if (/^\t/m.test(compose)) return 'tabs';
	const services = afterServices(compose);
	if (services === undefined) return 'noServices';
	if (services.startsWith('{')) return flowKeys(services).length > 0 ? undefined : 'noServices';
	// Something else than services on the same line, such as `null`. An anchor or a tag can be there.
	return /^[^\s#&!]/.test(services) ? 'noServices' : undefined;
}

/** The service names under `services:`, as written (two-space or deeper indented keys). */
export function composeServices(compose: string): string[] {
	const services = afterServices(compose);
	if (services === undefined) return [];
	if (services.startsWith('{')) return flowKeys(services);
	const names: string[] = [];
	let indent: number | undefined;
	for (const line of services.split('\n').slice(1)) {
		if (!line.trim() || /^\s*#/.test(line)) continue;
		if (/^\S/.test(line)) break;
		const match = /^(\s+)([\w.-]+):\s*(#.*)?$/.exec(line);
		if (!match) continue;
		indent ??= match[1].length;
		if (match[1].length === indent) names.push(match[2]);
	}
	return names;
}

/** What follows `services:`. A file can also be one pair of braces, as in JSON. */
function afterServices(compose: string): string | undefined {
	const isBraces = compose
		.replace(/^\s*(#.*|---)$/gm, '')
		.trimStart()
		.startsWith('{');
	const key = isBraces ? /[{,]\s*(["']?)services\1\s*:/ : /^(["']?)services\1[ \t]*:(?=\s|$)/m;
	const match = key.exec(compose);
	if (!match) return undefined;
	const rest = compose.slice(match.index + match[0].length);
	// The brace can be on the next line.
	return /^\s*\{/.test(rest) ? rest.trimStart() : rest.replace(/^[ \t]+/, '');
}

/** The keys of `{ web: { image: nginx }, db: … }`, not the ones inside them. */
function flowKeys(text: string): string[] {
	const keys: string[] = [];
	let depth = 0;
	let key: string | undefined;
	// Quoted text and comments count as one piece: their braces and commas mean nothing.
	for (const [piece] of text.matchAll(/"(?:\\.|[^"\\])*"|'[^']*'|(?<=\s)#.*|[^]/g)) {
		if (piece === '{' || piece === '[') {
			depth++;
			if (depth === 1) key = '';
		} else if (piece === '}' || piece === ']') {
			depth--;
			if (depth === 0) break;
		} else if (depth !== 1 || piece.startsWith('#')) continue;
		else if (piece === ',') key = '';
		else if (key === undefined) continue;
		else if (piece === ':') {
			keys.push(key.trim());
			key = undefined;
		} else key += piece.length > 1 ? piece.slice(1, -1) : piece;
	}
	return keys;
}
