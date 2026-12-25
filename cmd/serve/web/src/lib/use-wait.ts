'use client';

import { useEffect, useState } from 'react';

/** Seconds left before another password can be tried, and a way to start the wait. */
export function useWait(): [number, (seconds: number) => void] {
	const [until, setUntil] = useState(0);
	const [now, setNow] = useState(0);

	useEffect(() => {
		if (!until) return;
		const timer = setInterval(() => {
			const time = Date.now();
			setNow(time);
			if (time >= until) setUntil(0);
		}, 500);
		return () => clearInterval(timer);
	}, [until]);

	const start = (seconds: number) => {
		const time = Date.now();
		setNow(time);
		setUntil(time + seconds * 1000);
	};
	return [until ? Math.max(1, Math.ceil((until - now) / 1000)) : 0, start];
}
