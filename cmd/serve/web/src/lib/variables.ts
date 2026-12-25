import type { VariablesByService } from './app-queries';

/** The variables of one service, as typed. */
export type VariableBlock = { service: string; text: string };

/** One NAME=value a line. Empty lines and comments are left out. */
export function parseVariables(text: string): Record<string, string> {
	const found: Record<string, string> = {};
	for (const line of text.split(/\r?\n/)) {
		const [, key, value] = /^\s*([^\s=#][^\s=]*)\s*=(.*)$/.exec(line) ?? [];
		if (key) found[key] = value.trim();
	}
	return found;
}

/** The first line that is neither a variable, a comment nor empty, counted from 1. */
export function strayLine(text: string): number | undefined {
	const index = text
		.split(/\r?\n/)
		.findIndex((line) => line.trim() && !/^\s*(#|[^\s=]+\s*=)/.test(line));
	return index < 0 ? undefined : index + 1;
}

export const toBlocks = (variables?: VariablesByService | null): VariableBlock[] =>
	Object.entries(variables ?? {}).map(([service, values]) => ({
		service,
		text: Object.entries(values)
			.map(([key, value]) => `${key}=${value}`)
			.join('\n')
	}));

export const fromBlocks = (blocks: VariableBlock[]): VariablesByService =>
	Object.fromEntries(
		blocks.map(({ service, text }) => [service.trim(), parseVariables(text)] as const)
	);

export type BlockProblem = 'unnamed' | 'repeated';

/** What is wrong with the name of each block, by its place in the list. */
export function checkBlocks(blocks: VariableBlock[]): Partial<Record<number, BlockProblem>> {
	const names = blocks.map(({ service }) => service.trim());
	const problems: Partial<Record<number, BlockProblem>> = {};
	names.forEach((name, index) => {
		if (!name) problems[index] = 'unnamed';
		else if (names.indexOf(name) < index) problems[index] = 'repeated';
	});
	return problems;
}

/** The service a file such as `api.env` or `.env.api` is for. Names of environments say nothing. */
export function serviceOfFile(file: string): string {
	const [, after, before] = /^\.env\.([\w-]+)$|^([\w-]+)\.env$/.exec(file) ?? [];
	const name = after ?? before ?? '';
	return /^(local|production|staging|development|test|example)$/.test(name) ? '' : name;
}
