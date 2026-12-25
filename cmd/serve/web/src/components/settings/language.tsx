'use client';

import { Segmented } from '@/components/ui/segmented';
import { saveLocale } from '@/lib/preferences';
import { useTexts } from '@/lib/texts';

const LANGUAGES = [
	{ value: 'en', label: 'English', lang: 'en' },
	{ value: 'fr', label: 'Français', lang: 'fr' }
];

export function Language() {
	const { locale, language } = useTexts();
	return (
		<Segmented
			name="language"
			label={language.title}
			options={LANGUAGES}
			value={locale}
			onChange={saveLocale}
		/>
	);
}
