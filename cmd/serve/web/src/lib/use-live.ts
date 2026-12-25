'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { everyMoment, followStream } from './follow-stream';

export type LiveStatus = 'connecting' | 'live' | 'offline';

/** What the server says something about. Only what is on the screen is asked for again. */
const TOPICS = ['apps', 'targets', 'jobs', 'dashboard'];

/**
 * Follows what changes on the server. It only says that something did, so everything on the page is
 * asked for again. Without this connection the page still asks by itself, less often.
 */
export function useLive(): LiveStatus {
	const client = useQueryClient();
	const [status, setStatus] = useState<LiveStatus>('connecting');

	useEffect(() => {
		let wasLost = false;
		const refresh = everyMoment(() => {
			for (const topic of TOPICS) void client.invalidateQueries({ queryKey: [topic] });
		});
		const stop = followStream({
			address: () => ({ url: '/api/v1/events' }),
			onMessage: ({ event }) => {
				if (event === 'hint') refresh.ask();
				return false;
			},
			onStatus: (now) => {
				setStatus(now === 'live' ? 'live' : 'offline');
				// Nobody said what changed in between.
				if (now === 'live' && wasLost) refresh.ask();
				wasLost = now !== 'live';
			},
			isOver: () => false
		});
		return () => {
			stop();
			refresh.stop();
		};
	}, [client]);

	return status;
}
