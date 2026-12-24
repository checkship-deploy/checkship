/** Every choice in Settings, Appearance. The first value of each one is its default. */
export const CHOICES = {
	theme: ['dark', 'light', 'system'],
	contrast: ['system', 'standard', 'high'],
	text: ['default', 'small', 'large', 'larger'],
	font: ['geist', 'system', 'legible'],
	links: ['hover', 'always'],
	density: ['comfortable', 'compact'],
	width: ['full', 'centered'],
	sidebar: ['expanded', 'collapsed'],
	marks: ['shown', 'hidden'],
	motion: ['system', 'reduced', 'full'],
	cursor: ['arrow', 'hand'],
	dates: ['relative', 'exact']
} as const;

type Choices = typeof CHOICES;
export type ChoiceName = keyof Choices;
export type Preferences = { [Name in ChoiceName]: Choices[Name][number] };

/** What "Start from" sets, on top of the defaults. */
export const PRESETS = {
	readable: { contrast: 'high', text: 'large', font: 'legible', links: 'always' },
	dense: { text: 'small', density: 'compact', sidebar: 'collapsed', width: 'full' }
} satisfies Record<string, Partial<Preferences>>;

/**
 * Puts the saved choices on <html>, as data-theme, data-text and so on: that is where the styles
 * and `usePreferences` read them. Theme, sidebar and language have their own keys, shared with the
 * pages in ../front, so a choice made in one half also holds in the other.
 *
 * It also runs as an inline script before anything is painted, so it can't use anything outside
 * its own body.
 */
export function applyPreferences(choices: Record<string, readonly string[]>) {
	const html = document.documentElement;
	const saved: Record<string, string | null | undefined> = {};
	try {
		if ((localStorage.getItem('locale') ?? navigator.language) === 'fr') {
			html.lang = 'fr';
			// The exported page is English. It stays hidden until the French texts are in place.
			html.dataset.wait = '';
		}
		saved.theme = localStorage.getItem('mode-watcher-mode');
		if (localStorage.getItem('checkship:sidebar-collapsed') === 'true') saved.sidebar = 'collapsed';
		Object.assign(saved, JSON.parse(localStorage.getItem('checkship:appearance') ?? '{}'));
	} catch {
		// Storage is blocked or damaged. The defaults apply.
	}
	for (const name in choices) {
		const wanted = saved[name];
		html.dataset[name] = wanted && choices[name].includes(wanted) ? wanted : choices[name][0];
	}
}

/** Applies the given choices and keeps them in this browser. */
export function savePreferences(changes: Partial<Preferences>) {
	const { dataset } = document.documentElement;
	Object.assign(dataset, changes);
	try {
		localStorage.setItem('mode-watcher-mode', dataset.theme!);
		localStorage.setItem('checkship:sidebar-collapsed', String(dataset.sidebar === 'collapsed'));
		const others = Object.keys(CHOICES).filter((name) => name !== 'theme' && name !== 'sidebar');
		localStorage.setItem(
			'checkship:appearance',
			JSON.stringify(Object.fromEntries(others.map((name) => [name, dataset[name]])))
		);
	} catch {
		// Storage is blocked. The choice lasts until the page is closed.
	}
	notify();
}

export function saveLocale(locale: string) {
	document.documentElement.lang = locale;
	try {
		localStorage.setItem('locale', locale);
	} catch {
		// The same.
	}
	notify();
}

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** For `useSyncExternalStore`: <html> is the store. */
export function subscribeToPreferences(listener: () => void) {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}
