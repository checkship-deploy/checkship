import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyPreferences, CHOICES, savePreferences } from './preferences';

describe('preferences', () => {
	const html = { lang: 'en', dataset: {} as Record<string, string> };
	let storage: Map<string, string>;

	beforeEach(() => {
		storage = new Map();
		html.lang = 'en';
		html.dataset = {};
		vi.stubGlobal('document', { documentElement: html });
		vi.stubGlobal('navigator', { language: 'en-US' });
		vi.stubGlobal('localStorage', {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => storage.set(key, value)
		});
	});
	afterEach(() => vi.unstubAllGlobals());

	it('uses the defaults when nothing is saved', () => {
		applyPreferences(CHOICES);
		expect(html.dataset).toMatchObject({ theme: 'dark', text: 'default', sidebar: 'expanded' });
	});

	it('finds what was saved again', () => {
		applyPreferences(CHOICES);
		savePreferences({ theme: 'light', sidebar: 'collapsed', text: 'larger' });
		html.dataset = {};
		applyPreferences(CHOICES);
		expect(html.dataset).toMatchObject({ theme: 'light', sidebar: 'collapsed', text: 'larger' });
	});

	it('shares theme, sidebar and language with the pages in ../front', () => {
		storage.set('mode-watcher-mode', 'system');
		storage.set('checkship:sidebar-collapsed', 'true');
		storage.set('locale', 'fr');
		applyPreferences(CHOICES);
		expect(html.dataset).toMatchObject({ theme: 'system', sidebar: 'collapsed' });
		expect(html.lang).toBe('fr');
	});

	it.each(['not json', 'null', '[]', '{"text":"huge","font":7}'])('ignores %s', (value) => {
		storage.set('checkship:appearance', value);
		storage.set('mode-watcher-mode', 'light');
		applyPreferences(CHOICES);
		expect(html.dataset).toMatchObject({ theme: 'light', text: 'default', font: 'geist' });
	});
});
