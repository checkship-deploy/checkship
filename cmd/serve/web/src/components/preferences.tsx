'use client';

import { useLayoutEffect } from 'react';
import { applyPreferences, CHOICES } from '@/lib/preferences';
import { useTexts } from '@/lib/texts';

/** Shows a page that waited for its language. Goes inside <body>, once. */
export function Preferences() {
	const { locale } = useTexts();
	useLayoutEffect(() => {
		// Again, for the crash page: it replaces <html>, and with it what the first run set.
		const html = document.documentElement;
		if (!html.dataset.theme) applyPreferences(CHOICES);
		if (html.lang === locale) delete html.dataset.wait;
	}, [locale]);
	return null;
}
