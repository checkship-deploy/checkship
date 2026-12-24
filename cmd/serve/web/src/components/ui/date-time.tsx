'use client';

import { useTexts } from '@/lib/texts';
import { formatDate } from '@/lib/dates';
import { usePreferences } from '@/lib/use-preferences';

/** A moment, the way Appearance says. The other way is in its tooltip. */
export function DateTime({ value }: { value: string }) {
	const { locale } = useTexts();
	const { dates } = usePreferences();
	return (
		<time
			dateTime={value}
			title={formatDate(value, locale, dates === 'exact' ? 'relative' : 'exact')}
		>
			{formatDate(value, locale, dates)}
		</time>
	);
}
