import type { Environment } from './queries';

export type Payload =
	| { kind: 'git'; branch: string; commit?: string }
	| { kind: 'compose'; compose: string }
	| { kind: 'archive'; file?: string };

/** Text between single quotes, which a shell leaves as it is. */
const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;

/** The request that makes the same deployment from a terminal or from CI. */
export function deployCommand(
	origin: string,
	app: string,
	environment: Environment,
	payload: Payload
): string {
	const lines = [
		`curl -i -X POST ${origin}/api/v1/apps/${app}/deployments`,
		'-H "Authorization: Bearer $CHECKSHIP_KEY"'
	];
	if (payload.kind === 'archive') {
		lines.push(
			`-F environment=${environment}`,
			`-F ${quoted(`archive=@${payload.file ?? 'project.tar.gz'}`)}`
		);
	} else {
		const body =
			payload.kind === 'git'
				? { git: { branch: payload.branch, hash: payload.commit || undefined } }
				: { raw: payload.compose };
		lines.push(
			'-H "Content-Type: application/json"',
			`-d ${quoted(JSON.stringify({ environment, ...body }))}`
		);
	}
	return lines.join(' \\\n  ');
}
