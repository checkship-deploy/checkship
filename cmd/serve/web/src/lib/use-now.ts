'use client';

import { useEffect, useState } from 'react';

/** The time, again every second while it runs. */
export function useNow(isRunning: boolean, every = 1000) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		if (!isRunning) return;
		const timer = setInterval(() => setNow(Date.now()), every);
		return () => clearInterval(timer);
	}, [isRunning, every]);
	return now;
}
