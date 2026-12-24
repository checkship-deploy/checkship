'use client';

import { useSyncExternalStore } from 'react';
import { subscribeToPreferences } from '../preferences';
import { en, type Texts } from './en';
import { fr } from './fr';

/** The texts in the reader's language. `applyPreferences` has put that language on <html>. */
export const useTexts = (): Texts =>
	useSyncExternalStore(
		subscribeToPreferences,
		() => (document.documentElement.lang === 'fr' ? fr : en),
		() => en
	);
