export const en = {
	locale: 'en',
	signIn: {
		title: 'Sign in',
		heading: 'Sign in to checkship',
		description: 'Use the email and password of your account.',
		email: 'Email',
		password: 'Password',
		submit: 'Sign in',
		submitting: 'Signing in...',
		firstAccount: 'New installation? The first account comes from',
		and: 'and',
		install: 'How to install',
		problems: {
			email: 'Enter a full email address, such as name@example.com.',
			password: 'Enter your password.',
			credentials: 'The email or password is wrong.',
			offline: "checkship didn't answer. Check that the server is running, then try again.",
			failed: 'Something went wrong on the server. Its logs have the details.'
		}
	},
	signedOut: {
		ended: 'This device was signed out. Sign in again to go on.',
		/** Before and after the seconds, which count down on their own. */
		wait: ['Five wrong passwords in a row. You can try again in ', ' s.']
	},
	shell: {
		main: 'Main',
		overview: 'Overview',
		apps: 'Applications',
		targets: 'Targets',
		failingTargets: (count: number) =>
			count === 1 ? '1 target needs attention' : `${count} targets need attention`,
		registries: 'Registries',
		backups: 'Backups',
		jobs: 'Jobs',
		queuedJobs: 'jobs queued',
		settings: 'Settings',
		recent: 'Recent',
		outcomes: {
			succeeded: 'Deployed',
			failed: 'Failed',
			running: 'Deploying',
			waiting: 'Waiting',
			cancelled: 'Cancelled'
		},
		documentation: 'Documentation',
		expand: 'Expand sidebar',
		collapse: 'Collapse sidebar',
		openMenu: 'Open menu',
		closeMenu: 'Close menu',
		accountMenu: (email: string) => `Account menu for ${email}`,
		apiKey: 'API key',
		theme: 'Theme',
		language: 'Language',
		signOut: 'Sign out',
		signingOut: 'Signing out...',
		signOutFailed: "checkship didn't answer. You are still signed in."
	},
	actions: {
		tryAgain: 'Try again',
		tryingAgain: 'Trying again...',
		cancel: 'Cancel',
		copied: 'Copied',
		show: 'Show',
		hide: 'Hide',
		showField: (label: string) => `Show: ${label}`,
		offline: "checkship didn't answer. Nothing was changed.",
		failed: 'Something went wrong on the server. Its logs have the details.'
	},
	settings: {
		title: 'Settings',
		description: 'How checkship looks here, and your account.',
		loading: 'Loading settings...',
		failed: "Settings didn't load",
		onThisPage: 'On this page',
		search: 'Search settings',
		clearSearch: 'Clear search',
		matching: (count: number, all: number) => `${count} of ${all} sections match`,
		noMatch: (query: string) => `No setting matches "${query}".`,
		includes: 'Includes: '
	},
	appearance: {
		title: 'Appearance',
		description: 'Applies at once and is kept in this browser.',
		changed: (count: number) => `${count} changed`,
		unchanged: 'These are the defaults.',
		reset: 'Reset appearance',
		wasReset: 'Back to the defaults.',
		undo: 'Undo',
		backTo: (option: string) => `Back to ${option}`,
		startFrom: 'Start from',
		use: 'Use',
		wasUsed: (preset: string) => `${preset} is on.`,
		presets: {
			readable: {
				label: 'Easier to read',
				description: 'High contrast, large Legible text, underlined links.'
			},
			dense: {
				label: 'More on screen',
				description: 'Small text, compact rows, closed sidebar.'
			}
		},
		groups: {
			color: 'Color',
			text: 'Text',
			layout: 'Layout',
			behavior: 'Behavior'
		},
		/** `keywords` are other words people search for. */
		choices: {
			theme: {
				label: 'Theme',
				description: 'System follows your computer.',
				keywords: 'mode night',
				options: { dark: 'Dark', light: 'Light', system: 'System' }
			},
			contrast: {
				label: 'Contrast',
				description: 'High makes text, lines and borders stand out more.',
				keywords: 'accessibility',
				options: { system: 'System', standard: 'Standard', high: 'High' }
			},
			text: {
				label: 'Text size',
				description: 'Buttons and spacing grow with the text.',
				keywords: 'zoom font',
				options: { default: 'Default', small: 'Small', large: 'Large', larger: 'Larger' }
			},
			font: {
				label: 'Font',
				description: 'Legible is Atkinson Hyperlegible, made for low vision.',
				keywords: 'typeface dyslexia',
				options: { geist: 'Geist', system: 'System', legible: 'Legible' }
			},
			links: {
				label: 'Link underlines',
				description: 'For links that look like plain text, such as application names.',
				keywords: 'underline',
				options: { hover: 'On hover', always: 'Always' }
			},
			density: {
				label: 'Density',
				description: 'Compact fits more rows on the screen.',
				keywords: 'spacing rows',
				options: { comfortable: 'Comfortable', compact: 'Compact' }
			},
			width: {
				label: 'Page width',
				description: 'Centered keeps lines short on large screens.',
				keywords: 'wide',
				options: { full: 'Full', centered: 'Centered' }
			},
			sidebar: {
				label: 'Sidebar',
				description: 'Collapsed shows only icons. Phones use a menu.',
				keywords: 'menu navigation',
				options: { expanded: 'Expanded', collapsed: 'Collapsed' }
			},
			marks: {
				label: 'Guide marks',
				description: 'The small + where the lines of a page cross.',
				keywords: 'grid lines',
				options: { shown: 'Shown', hidden: 'Hidden' }
			},
			motion: {
				label: 'Motion',
				description: 'Reduced stops loaders, drawings and transitions.',
				keywords: 'animation',
				options: { system: 'System', reduced: 'Reduced', full: 'Full' }
			},
			cursor: {
				label: 'Cursor on buttons',
				description: 'Links always show a hand.',
				keywords: 'pointer mouse',
				options: { arrow: 'Arrow', hand: 'Hand' }
			},
			dates: {
				label: 'Dates',
				description: 'Exact shows the date and time in your time zone.',
				keywords: 'time hour',
				options: { relative: 'Relative', exact: 'Exact' }
			}
		}
	},
	language: {
		title: 'Language',
		description: 'For this browser.',
		/** Search finds these too. */
		words: ['English', 'Français']
	},
	email: {
		title: 'Email',
		description: 'What you sign in with.',
		words: ['Account'],
		label: 'Email',
		current: 'Current password',
		why: 'To make sure it is you.',
		submit: 'Save email',
		submitting: 'Saving...',
		saved: 'Email saved. Sign in with it next time.',
		problems: {
			invalid: 'Enter a full email address, such as name@example.com.',
			taken: 'Another account uses this email.',
			same: 'This is already your email.'
		}
	},
	password: {
		title: 'Password',
		description: 'You stay signed in here. Every other device is signed out.',
		words: ['Current password', 'New password'],
		current: 'Current password',
		next: 'New password',
		advice: 'A few words in a row are easy to remember.',
		length: (count: number, min: number) => `${count} of ${min} characters`,
		longEnough: 'Long enough',
		submit: 'Change password',
		submitting: 'Changing...',
		saved: 'Password changed. Every other device is signed out.',
		keyStillWorks: 'Your API key still works.',
		newKey: 'Make a new one',
		ifKnown: 'if someone knew your password.',
		problems: {
			noCurrent: 'Enter your current password.',
			wrongCurrent: "That isn't your current password.",
			empty: 'Enter a new password.',
			short: 'Use at least 15 characters.',
			long: 'Use a shorter one: 72 letters at most, and accented ones count double.',
			current: 'This is the password you have now.',
			email: "Don't use your email as the password."
		},
		forgot: {
			title: 'Forgot the current one?',
			description:
				'Run this on the server, in the folder of your compose file. It asks for a new password and signs every device out.',
			command: 'Command',
			copy: 'Copy the command'
		}
	},
	devices: {
		title: 'Devices',
		description:
			'Where your account is signed in. A device that is not used for 14 days is signed out.',
		words: ['Active sessions', 'Sign out other devices'],
		loading: 'Loading devices...',
		failed: "Your devices didn't load. checkship didn't answer.",
		name: (browser: string, system: string) =>
			browser && system ? `${browser} on ${system}` : browser || system || 'Unknown browser',
		current: 'This device',
		active: 'Active',
		signedIn: 'signed in',
		expires: (days: number) =>
			`Signed out in ${days} ${days === 1 ? 'day' : 'days'} unless it is used`,
		alone: 'No other device is signed in.',
		signOut: 'Sign out',
		question: (name: string) =>
			`${name} is signed out right away. Whoever uses it has to sign in again.`,
		confirm: 'Sign out device',
		signingOut: 'Signing out...',
		done: (name: string) => `${name} is signed out.`,
		others: 'Sign out all others',
		othersQuestion: (count: number) =>
			`${count} devices are signed out right away. This one stays signed in.`,
		othersConfirm: 'Sign out the others',
		othersDone: 'Every other device is signed out.'
	},
	apiKey: {
		title: 'API key',
		description: 'Lets your CI deploy without a password.',
		words: ['Deploy from CI', 'Regenerate the key'],
		hidden: 'Hidden key',
		show: 'Show the key',
		copy: 'Copy the key',
		ready: 'New key ready. Update it in your CI.',
		ci: 'Deploy from CI',
		/** Before and after the name of the secret. */
		ciSteps: ['Save the key as', 'in your CI secrets, then send this request.'],
		example: 'Example request',
		copyExample: 'Copy the request',
		seen: 'Someone saw the key?',
		regenerate: 'Regenerate',
		question:
			'The old key stops working right away. Every CI job that uses it fails until you update it.',
		confirm: 'Regenerate key',
		regenerating: 'Regenerating...'
	},
	about: {
		title: 'About',
		description: 'This installation of checkship.',
		words: ['Version', 'Documentation', 'Backup storage'],
		version: 'Version',
		created: 'Account created',
		backups: 'Where backups go',
		backupStorage: 'Backup storage',
		project: 'Project',
		source: 'Source code',
		credits: 'Credits'
	},
	notFound: {
		title: 'Page not found',
		description: 'The address may be mistyped, or the page was removed.',
		action: 'Go to the overview'
	},
	crashed: {
		title: 'checkship stopped working here',
		description: 'Something broke in the browser. Your applications keep running.',
		action: 'Reload',
		pending: 'Reloading...'
	}
};

export type Texts = typeof en;
