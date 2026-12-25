'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { DetailLoader } from './detail';
import { useNote } from './panes';

/** What this page showed is gone from the server: goes back to the list, and says so there. */
export function Left({ note: text, href }: { note: string; href: string }) {
	const note = useNote();
	const router = useRouter();
	useEffect(() => {
		note(text, href);
		router.replace(href);
		// Once, when it is gone.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);
	return <DetailLoader />;
}
