'use client';

import { useEffect, useState } from 'react';
import { useDeploymentText } from './app-queries';
import { applyLogMessage, initialLogStreamState } from './deployment-logs';
import { everyMoment, followStream, MOST_FAILURES } from './follow-stream';

export type DeploymentLog = {
	text: string;
	/** `lost` while it tries to connect again, `failed` when the log can't be read at all. */
	status: 'loading' | 'live' | 'lost' | 'over' | 'failed';
	retry: () => void;
	isRetrying: boolean;
};

/**
 * The log of a deployment, as it is written while the deployment runs. When the live log can't be
 * read, because of a proxy for example, the whole log is asked for again and again instead. Use a
 * new key for another deployment.
 */
export function useDeploymentLog(app: string, number: number, isRunning: boolean): DeploymentLog {
	// The last lines can come after the deployment itself is over.
	const [isFollowed] = useState(isRunning);
	const [status, setStatus] = useState<'loading' | 'live' | 'lost' | 'over' | 'refused'>('loading');
	const [text, setText] = useState('');

	const usesWhole = !isFollowed || status === 'refused';
	const whole = useDeploymentText(app, number, { enabled: usesWhole, isRunning });

	useEffect(() => {
		if (!isFollowed) return;
		let log = initialLogStreamState;
		const drawing = everyMoment(() => setText(log.text));
		const stop = followStream({
			address: () => ({
				url: `/api/v1/apps/${app}/deployments/${number}/logs/stream?offset=${log.offset}`,
				resume: log.offset ? String(log.offset) : undefined
			}),
			onMessage: (message) => {
				log = applyLogMessage(log, message);
				drawing.ask();
				if (log.ended) setStatus('over');
				return log.ended;
			},
			onStatus: (now) => setStatus(now === 'live' ? 'live' : 'lost'),
			isOver: (failures, refused) => {
				if (!refused && failures <= MOST_FAILURES) return false;
				setStatus('refused');
				return true;
			}
		});
		return () => {
			stop();
			drawing.stop();
		};
	}, [app, number, isFollowed]);

	const other = { retry: () => void whole.refetch(), isRetrying: whole.isFetching };
	if (status !== 'refused' && isFollowed) return { text, status, ...other };
	if (whole.data !== undefined) {
		return { text: whole.data, status: isRunning ? 'live' : 'over', ...other };
	}
	return { text, status: whole.isError ? 'failed' : 'loading', ...other };
}
