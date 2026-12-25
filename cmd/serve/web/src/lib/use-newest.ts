'use client';

import { useEffect, useRef } from 'react';

/**
 * Keeps the end of a list in view while its content grows. `onChange` says when the reader
 * scrolled up from it, and when they came back.
 */
export function useNewest<Element extends HTMLElement>(
	content: unknown,
	isFollowing: boolean,
	onChange: (isFollowing: boolean) => void
) {
	const box = useRef<Element>(null);
	const lastTop = useRef(0);

	const toEnd = () => {
		if (!box.current) return;
		box.current.scrollTop = box.current.scrollHeight;
		lastTop.current = box.current.scrollTop;
	};
	useEffect(() => {
		if (isFollowing) toEnd();
	}, [content, isFollowing]);

	const onScroll = () => {
		if (!box.current) return;
		const { scrollHeight, scrollTop, clientHeight } = box.current;
		const isUp = scrollTop < lastTop.current;
		lastTop.current = scrollTop;
		if (scrollHeight - scrollTop - clientHeight < 24) {
			if (!isFollowing) onChange(true);
		} else if (isFollowing) {
			// Lines get their real height when they come into view, which moves the end.
			if (isUp) onChange(false);
			else toEnd();
		}
	};
	return { box, onScroll };
}
