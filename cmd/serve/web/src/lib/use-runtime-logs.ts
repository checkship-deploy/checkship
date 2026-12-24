'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { api } from './api';
import { everyMoment, followStream, MOST_FAILURES } from './follow-stream';
import type { Environment } from './queries';
import {
	LineBuffer,
	type LogLine,
	type ServiceEvent,
	type ServiceState,
	type ViewLine
} from './runtime-logs';

/** Why the logs stopped and won't come back by themselves. */
export type LogsProblem =
	'no_containers' | 'logs_unavailable' | 'too_many_streams' | 'not_found' | 'failed';

type Logs = {
	status: 'connecting' | 'live' | 'reconnecting' | 'stopped';
	problem?: LogsProblem;
	lines: ViewLine[];
	/** Older lines were left out to make room. */
	isCut: boolean;
	/** How many lines came since the start. */
	received: number;
	/** Containers that Docker stopped because there was no memory left for them. */
	outOfMemory: string[];
};

const START: Logs = {
	status: 'connecting',
	lines: [],
	isCut: false,
	received: 0,
	outOfMemory: []
};

const servicesKey = (app: string, environment: Environment) => [
	'apps',
	app,
	'services',
	environment
];

/** The containers of an environment, and how each one is. */
export const useServices = (app: string, environment: Environment) =>
	useQuery({
		queryKey: servicesKey(app, environment),
		queryFn: () => api<ServiceState[]>('GET', `/apps/${app}/services?environment=${environment}`),
		refetchInterval: 30_000
	});

/**
 * What the containers of an environment write, as it comes. Everything here belongs to one
 * connection: use a new key to start again, or for another environment.
 */
export function useRuntimeLogs(app: string, environment: Environment, tail: number) {
	const client = useQueryClient();
	const [buffer] = useState(() => new LineBuffer());
	const [logs, setLogs] = useState(START);

	useEffect(() => {
		let resume: string | undefined;
		let received = 0;
		let servicesTimer: ReturnType<typeof setTimeout> | undefined;
		const lines = everyMoment(() =>
			setLogs((now) => ({ ...now, lines: buffer.lines, isCut: buffer.dropped, received }))
		);
		const stopWith = (problem: LogsProblem) => {
			setLogs((now) => ({ ...now, status: 'stopped', problem }));
			return true;
		};

		const stop = followStream({
			address: () => {
				const query = new URLSearchParams({ environment, tail: String(tail) });
				if (resume) query.set('since', resume);
				return { url: `/api/v1/apps/${app}/logs?${query}`, resume };
			},
			onMessage: ({ event, data, id }) => {
				if (event === 'logs') {
					if (id) resume = id;
					received += buffer.append(read<LogLine[]>(data) ?? []);
					lines.ask();
				} else if (event === 'state') {
					const change = read<ServiceEvent>(data);
					if (change?.action === 'oom' || change?.action === 'start') {
						setLogs((now) => {
							const others = now.outOfMemory.filter((name) => name !== change.container);
							return {
								...now,
								outOfMemory: change.action === 'oom' ? [...others, change.container] : others
							};
						});
					}
					// A container started or stopped. Several often do together.
					clearTimeout(servicesTimer);
					servicesTimer = setTimeout(
						() => client.invalidateQueries({ queryKey: servicesKey(app, environment) }),
						500
					);
				} else if (event === 'error') {
					const code = read<{ code?: string }>(data)?.code;
					return stopWith(code === 'logs_unavailable' ? code : 'failed');
				}
				return false;
			},
			onStatus: (status) => setLogs((now) => ({ ...now, status })),
			isOver: async (failures, refused) => {
				// A dropped connection comes back. So can a target that didn't answer the server.
				if (!refused || (refused.status >= 500 && failures <= MOST_FAILURES)) return false;
				const code = ((await refused.json().catch(() => null)) as { code?: string } | null)?.code;
				if (
					code === 'no_containers' ||
					code === 'logs_unavailable' ||
					code === 'too_many_streams'
				) {
					return stopWith(code);
				}
				return stopWith(refused.status === 404 ? 'not_found' : 'failed');
			}
		});

		return () => {
			stop();
			lines.stop();
			clearTimeout(servicesTimer);
		};
	}, [app, environment, tail, buffer, client]);

	const clear = () => {
		buffer.clear();
		setLogs((now) => ({ ...now, lines: [], isCut: false }));
	};

	return { ...logs, clear };
}

function read<T>(data: string): T | undefined {
	try {
		return JSON.parse(data) as T;
	} catch {
		return undefined;
	}
}
