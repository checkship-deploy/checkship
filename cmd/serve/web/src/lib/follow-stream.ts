import { leaveToSignIn } from './api';
import { createSSEParser, type SSEMessage } from './runtime-logs';

/** Seconds are too long to wait for the first tries. */
const DELAYS = [1_000, 2_000, 5_000, 10_000];
export const MOST_FAILURES = DELAYS.length;

type Stream = {
	/** Asked before each connection, so it can resume where the last one stopped. */
	address: () => { url: string; resume?: string };
	/** True once nothing more will come. */
	onMessage: (message: SSEMessage) => boolean;
	onStatus: (status: 'live' | 'reconnecting') => void;
	/**
	 * After a connection dropped, or was refused with this response. True to stop trying.
	 * `failures` counts the ones in a row.
	 */
	isOver: (failures: number, refused?: Response) => boolean | Promise<boolean>;
};

/**
 * Reads server-sent events, and connects again when the connection drops. EventSource hides the
 * status of the response, which says why there is nothing to read. Returns how to stop.
 */
export function followStream({ address, onMessage, onStatus, isOver }: Stream): () => void {
	const { signal, abort } = withAbort();
	let failures = 0;

	/** True when it must not be opened again. */
	const connect = async (): Promise<boolean> => {
		const { url, resume } = address();
		const headers: Record<string, string> = { Accept: 'text/event-stream' };
		if (resume) headers['Last-Event-ID'] = resume;

		let response: Response;
		try {
			response = await fetch(url, { headers, signal, cache: 'no-store' });
		} catch {
			return signal.aborted || isOver(++failures);
		}
		if (response.status === 401) return leaveToSignIn();
		if (!response.ok || !response.body) return isOver(++failures, response);

		onStatus('live');
		let isDone = false;
		const parser = createSSEParser((message) => {
			failures = 0;
			isDone = onMessage(message) || isDone;
		});
		const reader = response.body.getReader();
		const decoder = new TextDecoder();
		try {
			while (!isDone) {
				const { value, done } = await reader.read();
				if (done) break;
				parser.push(decoder.decode(value, { stream: true }));
			}
			if (isDone) await reader.cancel();
		} catch {
			// It dropped, or it was stopped.
		}
		return isDone || signal.aborted || isOver(++failures);
	};

	const run = async () => {
		while (!(await connect()) && !signal.aborted) {
			onStatus('reconnecting');
			const delay = DELAYS[Math.min(failures, DELAYS.length) - 1];
			await new Promise((resolve) => setTimeout(resolve, delay));
			if (signal.aborted) return;
		}
	};
	void run();

	return abort;
}

function withAbort() {
	const controller = new AbortController();
	return { signal: controller.signal, abort: () => controller.abort() };
}

/** Lines can come one by one, hundreds in a second: what they change is drawn ten times a second. */
export function everyMoment(draw: () => void): { ask: () => void; stop: () => void } {
	let timer: ReturnType<typeof setTimeout> | undefined;
	return {
		ask: () => {
			timer ??= setTimeout(() => {
				timer = undefined;
				draw();
			}, 100);
		},
		stop: () => clearTimeout(timer)
	};
}
