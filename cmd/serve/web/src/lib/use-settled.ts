'use client';

import { useEffect, useState } from 'react';

/** The value once nobody changed it for a moment, for what is asked of the server. */
export function useSettled<T>(value: T, wait = 250) {
	const [settled, setSettled] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setSettled(value), wait);
		return () => clearTimeout(timer);
	}, [value, wait]);
	return settled;
}
