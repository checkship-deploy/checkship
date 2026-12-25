import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { followStream } from './follow-stream';
import type { SSEMessage } from './runtime-logs';

const stream = (text: string) => new Response(text, { status: 200 });
const event = (id: number, text: string) => `id: ${id}\nevent: logs\ndata: ${text}\n\n`;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

function follow(answers: (() => Response)[], most = 4) {
	const fetched = vi.fn(async (...sent: [string, RequestInit]) => {
		void sent;
		const answer = answers.shift();
		if (!answer) throw new TypeError('offline');
		return answer();
	});
	vi.stubGlobal('fetch', fetched);
	const messages: SSEMessage[] = [];
	const statuses: string[] = [];
	const refused: number[] = [];
	const stop = followStream({
		address: () => ({ url: '/logs', resume: messages.at(-1)?.id }),
		onMessage: (message) => {
			messages.push(message);
			return message.data === 'end';
		},
		onStatus: (status) => statuses.push(status),
		isOver: (failures, response) => {
			if (response) refused.push(response.status);
			return failures >= most;
		}
	});
	return { fetched, messages, statuses, refused, stop };
}

describe('followStream', () => {
	test('connects again after a drop, from the last event', async () => {
		const { fetched, messages, statuses } = follow([
			() => stream(event(7, 'one')),
			() => stream(event(9, 'end'))
		]);
		await vi.advanceTimersByTimeAsync(1_000);
		expect(messages.map(({ data }) => data)).toEqual(['one', 'end']);
		expect(statuses).toEqual(['live', 'reconnecting', 'live']);
		expect(fetched.mock.calls[1][1].headers).toMatchObject({ 'Last-Event-ID': '7' });
		await vi.advanceTimersByTimeAsync(60_000);
		expect(fetched).toHaveBeenCalledTimes(2);
	});

	test('waits longer each time, then stops when told to', async () => {
		const { fetched, refused } = follow([() => new Response('{}', { status: 502 })], 3);
		await vi.advanceTimersByTimeAsync(999);
		expect(fetched).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		expect(fetched).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(60_000);
		expect(fetched).toHaveBeenCalledTimes(3);
		expect(refused).toEqual([502]);
	});

	test('stops with the page', async () => {
		const { fetched, stop } = follow([() => stream(event(1, 'one'))]);
		await vi.advanceTimersByTimeAsync(10);
		stop();
		await vi.advanceTimersByTimeAsync(60_000);
		expect(fetched).toHaveBeenCalledTimes(1);
	});
});
