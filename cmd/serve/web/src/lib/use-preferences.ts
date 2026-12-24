'use client';

import { useSyncExternalStore } from 'react';
import { CHOICES, subscribeToPreferences, type ChoiceName, type Preferences } from './preferences';

const NAMES = Object.keys(CHOICES) as ChoiceName[];
const DEFAULTS = NAMES.map((name) => CHOICES[name][0]).join(' ');

/** The choices that apply now. */
export function usePreferences(): Preferences {
	// One text for all of them, because a store has to return the same value when nothing changed.
	const values = useSyncExternalStore(
		subscribeToPreferences,
		() => NAMES.map((name) => document.documentElement.dataset[name]).join(' '),
		() => DEFAULTS
	).split(' ');
	return Object.fromEntries(NAMES.map((name, at) => [name, values[at]])) as Preferences;
}
