'use client';

import { useTexts } from '..';
import { en } from './en';
import { fr } from './fr';

export type TemplateText = keyof typeof en;

/** What templates say, by key, in the reader's language. */
export function useTemplateTexts(): (key: TemplateText) => string {
	const texts: Record<TemplateText, string> = useTexts().locale === 'fr' ? fr : en;
	return (key) => texts[key];
}
