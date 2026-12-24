'use client';

import { useEffect, useState } from 'react';

/** The time, again every second while it runs. */
export function useNow(isRunning: boolean) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		if (!isRunning) return;
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, [isRunning]);
	return now;
}
