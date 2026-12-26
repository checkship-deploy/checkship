/**
 * Pure helpers for the live deployment log: what the stream's
 * messages do to the log shown, and how image downloads collapse to one line per layer.
 */
import { ERROR_PATTERN, stripAnsi, type SSEMessage } from './runtime-logs';

// ---------------------------------------------------------------------------------------------
// Stream messages (GET /api/v1/apps/{id}/deployments/{number}/logs/stream)
// ---------------------------------------------------------------------------------------------

export type LogStreamState = {
	/** The raw log received so far. */
	text: string;
	/** Byte offset reached in the log file, where a reconnection resumes. */
	offset: number;
	/** The deployment has finished and everything was received. */
	ended: boolean;
};

export const initialLogStreamState: LogStreamState = { text: '', offset: 0, ended: false };

/** Applies one server-sent event; unknown or unreadable ones change nothing. */
export function applyLogMessage(state: LogStreamState, message: SSEMessage): LogStreamState {
	switch (message.event) {
		case 'logs': {
			let chunk: string;
			try {
				chunk = (JSON.parse(message.data) as { text?: string }).text ?? '';
			} catch {
				return state;
			}
			const offset = Number(message.id);
			return {
				...state,
				text: state.text + chunk,
				offset: Number.isFinite(offset) && offset >= 0 ? offset : state.offset
			};
		}
		case 'reset':
			// The log on the server is not the one we had (shorter than where we were).
			return { ...state, text: '', offset: 0 };
		case 'end':
			return { ...state, ended: true };
		default:
			return state;
	}
}

// ---------------------------------------------------------------------------------------------
// Progress lines
// ---------------------------------------------------------------------------------------------

// Compose, one line per layer event: " 9d1f1a2f4c71 Downloading [====>   ]  83.4MB/115.5MB"
const composeLayer = /^\s?([0-9a-f]{12}) \S/;
// BuildKit base image layers: "#4 sha256:f9ab… 4.19MB / 12.67MB 16.7s" (and "… done")
const buildkitLayer = /^#(\d+) (sha256:[0-9a-f]+) [\d.]+\s?[kKMGT]?i?B \/ /;

function layerKey(line: string): string | undefined {
	const compose = composeLayer.exec(line);
	if (compose) return compose[1];
	const buildkit = buildkitLayer.exec(line);
	if (buildkit) return `#${buildkit[1]} ${buildkit[2]}`;
	return undefined;
}

/**
 * Shows each image layer once inside a run of layer lines, with its latest status, the way the
 * Docker CLI does in a terminal: a download reads as lines that move instead of hundreds of
 * them. Any other line ends the run, so steps, warnings and build output are never touched.
 * Only for display; copying uses the raw log. `collapsed` is the number of lines hidden.
 */
export function compactProgress(text: string): { text: string; collapsed: number } {
	const lines = text.split('\n');
	const out: string[] = [];
	let run = new Map<string, number>();
	let collapsed = 0;

	for (const line of lines) {
		const key = layerKey(line);

		if (key === undefined) {
			run = new Map();
			out.push(line);
			continue;
		}

		const at = run.get(key);
		if (at === undefined) {
			run.set(key, out.length);
			out.push(line);
		} else {
			out[at] = line;
			collapsed++;
		}
	}

	return { text: collapsed === 0 ? text : out.join('\n'), collapsed };
}

// ---------------------------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------------------------

export type Level = 'step' | 'info' | 'warn' | 'error';

export type DeploymentLine = {
	id: number;
	/** What checkship put in front of its own lines. Those of Docker have none. */
	level?: Level;
	text: string;
	isError: boolean;
};

const TAGGED = /^\[(STEP|INFO|WARN|ERROR)\] ?(.*)$/;

export function readLines(text: string): DeploymentLine[] {
	const lines = stripAnsi(text).split('\n');
	if (lines.at(-1) === '') lines.pop();
	return lines.map((line, id) => {
		const [, tag, rest] = TAGGED.exec(line) ?? [];
		const level = tag?.toLowerCase() as Level | undefined;
		return {
			id,
			level,
			text: rest ?? line,
			isError: level ? level === 'error' : ERROR_PATTERN.test(line)
		};
	});
}

/** Every word has to be in the line, and a word after a dash can't be. */
export function searchLines(lines: DeploymentLine[], query: string, onlyErrors: boolean) {
	const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0 && !onlyErrors) return lines;
	return lines.filter(({ text, level, isError }) => {
		if (onlyErrors && !isError) return false;
		const line = `${level ?? ''} ${text}`.toLowerCase();
		return words.every((word) =>
			// A dash alone: someone still types the word.
			word.startsWith('-') ? word === '-' || !line.includes(word.slice(1)) : line.includes(word)
		);
	});
}

/** What checkship or Docker said when it stopped: the last line that is an error. */
export const lastError = (lines: DeploymentLine[]) =>
	lines.findLast(({ level }) => level === 'error')?.text ??
	lines.findLast(({ isError }) => isError)?.text;

/** The reasons that have a sentence and something to check. */
export type Failure =
	| 'build'
	| 'image'
	| 'start'
	| 'clone'
	| 'commit'
	| 'checkout'
	| 'noFile'
	| 'badFile'
	| 'archive'
	| 'archiveGone'
	| 'disk'
	| 'target'
	| 'targetBusy'
	| 'targetLost'
	| 'moved'
	| 'helper'
	| 'restarted'
	| 'other';

const FAILURES: Record<string, Failure> = {
	git_clone_failed: 'clone',
	git_resolve_failed: 'commit',
	git_checkout_failed: 'checkout',
	compose_file_open_failed: 'noFile',
	no_valid_source_found: 'noFile',
	compose_file_malformed: 'badFile',
	open_archive_failed: 'archiveGone',
	read_archive_failed: 'archive',
	unzip_archive_failed: 'archive',
	write_archive_directory_failed: 'disk',
	write_archive_file_failed: 'disk',
	write_compose_failed: 'disk',
	artifact_open_logger_failed: 'disk',
	artifact_prepare_build_directory_failed: 'disk',
	target_configuration_failed: 'target',
	target_configuration_in_progress: 'targetBusy',
	target_connect_failed: 'targetLost',
	app_target_changed: 'moved',
	helper_image_pull_failed: 'helper',
	server_reset: 'restarted'
};

/** `compose_failed` covers all that Docker does, so what it said tells them apart. */
export function failureOf(code: string | null | undefined, error = ''): Failure {
	if (code !== 'compose_failed') return FAILURES[code ?? ''] ?? 'other';
	if (
		/manifest|pull access denied|repository does not exist|no such image|unauthorized/i.test(error)
	)
		return 'image';
	return /failed to solve|dockerfile|exit code/i.test(error) ? 'build' : 'start';
}
