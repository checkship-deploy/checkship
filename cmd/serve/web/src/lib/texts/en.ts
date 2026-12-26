import { apps } from './apps/en';
import { backups } from './backups/en';
import { overview } from './overview/en';

export const en = {
	locale: 'en',
	apps,
	backups,
	overview,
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
	/** In the texts below, `code` and **strong** are shown as such. */
	common: {
		change: 'Change',
		close: 'Close',
		save: 'Save',
		saving: 'Saving...',
		saved: 'Saved.',
		back: 'Back',
		next: 'Next',
		delete: 'Delete',
		deleting: 'Deleting...',
		creating: 'Creating...',
		newTab: ', opens in a new tab',
		typeName: (name: string) => `Type **${name}** to confirm`,
		mayBeDeleted: 'It may have been deleted.',
		notFound: 'Not found',
		copyThis: (name: string) => `Copy: ${name}`,
		actionsFor: (name: string) => `Actions for ${name}`,
		environment: 'Environment',
		optional: '(optional)',
		brokenHere: 'Broken here',
		environments: { production: 'Production', staging: 'Staging' },
		applications: (count: number) => (count === 1 ? '1 application' : `${count} applications`),
		environmentCount: (count: number) => (count === 1 ? '1 environment' : `${count} environments`),
		ago: (duration: string) => `${duration} ago`
	},
	charts: {
		withKeys: (label: string) => `${label}, use the arrow keys`,
		hint: 'Point at a day, or use the arrow keys.',
		asTable: 'Show as table',
		asChart: 'Show chart',
		day: 'Day'
	},
	files: {
		choose: (what: string) => `Choose ${what}`,
		orDrop: 'or drop it here',
		remove: 'Remove the file'
	},
	deployments: {
		title: 'Deployments, last 30 days',
		logs: 'Logs',
		logsOf: (app: string) => `Logs of ${app}`,
		byDay: 'Deployments by day',
		lastDays: 'Last 30 days',
		whatToShow: 'What to show',
		count: 'Deployments',
		time: 'Deploy time',
		timeByDay: 'Deploy time by day',
		usual: 'Usual',
		slowest: 'Slowest',
		took: (usual: string, slowest: string) => `usually ${usual}, slowest ${slowest}`,
		noneThatDay: 'no deployment that worked',
		deployments: (count: number) => (count === 1 ? '1 deployment' : `${count} deployments`),
		failed: (count: number) => `${count} failed`,
		other: (count: number) => `${count} cancelled or not finished`,
		worked: 'Worked',
		failedOnes: 'Failed',
		otherOnes: 'Other',
		loading: 'Loading deployments...',
		notLoaded: "The deployments didn't load. checkship didn't answer.",
		last: (count: number, failed: number) => `Last ${count} deployments, ${failed} failed`,
		status: {
			succeeded: (number: number) => `#${number} is running`,
			failed: (number: number) => `#${number} failed`,
			running: (number: number) => `#${number} is deploying`,
			waiting: (number: number) => `#${number} is waiting`,
			cancelled: (number: number) => `#${number} was cancelled`
		},
		none: 'Not deployed yet'
	},
	targets: {
		title: 'Targets',
		add: 'New',
		all: 'All targets',
		description: 'The machines your applications run on.',
		search: 'Search targets',
		searchHint: 'Search',
		noMatch: (query: string) => `No target matches "${query}".`,
		clearSearch: 'Clear search',
		loading: 'Loading targets...',
		failed: "The targets didn't load",
		failedReason: "checkship didn't answer. Your applications keep running.",
		empty: 'Add your first target',
		emptyReason: 'A machine with Docker for your applications: this one, or a server over SSH.',
		newTarget: 'New target',
		needs: 'What a server needs',
		notFound: 'Target not found',
		thisMachine: 'This machine',
		states: {
			ready: 'Ready',
			failed: 'Setup failed',
			configuring: 'Setting up',
			deleting: 'Deleting'
		},
		key: {
			runs: 'Runs',
			failed: 'Failed',
			waits: 'Waits',
			note: 'One container for each environment.'
		},
		down: (name: string) => `**${name}** couldn't be set up. Deployments to it fail.`,
		seeWhy: 'See why',
		numbers: {
			readyOf: (count: number, all: number) => `${count} of ${all}`,
			ready: 'ready',
			environments: (count: number): string => (count === 1 ? 'environment' : 'environments'),
			deployments: (count: number): string => (count === 1 ? 'deployment' : 'deployments'),
			period: 'in 30 days',
			worked: 'worked',
			failed: (count: number) => (count === 0 ? 'none failed' : `${count} failed`),
			usual: 'usual time',
			usualNote: 'half are faster'
		},
		byTarget: 'Deployments by target',
		workedShare: (share: string) => `${share} worked`,
		noneYet: 'None yet',
		overview: 'Overview',
		settings: 'Settings',
		setUp: 'Set up',
		lines: {
			failed: 'Deployments to it fail until this is fixed.',
			configuring: 'Deployments wait until it is ready. Usually under a minute.',
			deleting: 'checkship removes what it installed, then it leaves the list.'
		},
		again: 'Set up again',
		settingUp: 'Setting up...',
		wrong: {
			title: 'What went wrong',
			hint: 'Check these, then set it up again',
			error: 'Error',
			copy: 'Copy the error',
			unknown: 'checkship got no reason.',
			reach: (host: string, port: number) => `\`${host}\` answers on port ${port}`,
			key: (user: string) => `The public key is in \`~${user}/.ssh/authorized_keys\``,
			docker: (user: string) => `\`${user}\` may use Docker there`,
			localDocker: 'Docker runs on this machine',
			port: (port: string) => `Another program already uses port ${port}, which the proxy needs`,
			findPort: (port: string) =>
				`Find it on the server with \`sudo ss -ltnp "sport = :${port}"\`, and stop it`,
			keepIt: 'Or keep it and route the traffic yourself: change the address to **I do it myself**',
			download: 'The server can download images from Docker Hub',
			changeAddress: 'Change the address'
		},
		apps: {
			title: 'Applications here',
			none: 'Nothing deploys here yet. Choose this target in the settings of an application.'
		},
		reached: {
			title: 'How it is reached',
			byCheckship: 'By checkship',
			byVisitors: 'By your visitors',
			ssh: (user: string, port: number) => `SSH, ${user}, port ${port}`,
			runs: 'Runs the containers',
			sameMachine: 'On the same machine',
			visitors: 'Visitors',
			proxy: 'Proxy',
			byProxy: 'Run by checkship',
			ownProxy: 'Your own proxy',
			youRoute: 'You route the traffic',
			tunnel: (connections: number) =>
				connections === 1 ? 'Tunnel, 1 connection' : `Tunnel, ${connections} connections`,
			dns: 'DNS records',
			noApps: 'None yet'
		},
		name: 'Name',
		nameHint: 'Only for you. Nothing changes on the server.',
		server: 'Server',
		serverFixed: (host: string) => `\`${host}\`, can't change. To move, add a new target.`,
		serverLocal: 'This machine, through its own Docker.',
		userAndPort: 'User and port',
		userPort: (user: string, port: number) => `\`${user}\`, port ${port}`,
		user: 'User',
		userHint: 'Must be allowed to use Docker.',
		port: 'Port',
		privateKey: 'Private key',
		keySaved: 'Saved. It is never shown again.',
		keyNone: 'None. checkship uses its own SSH config.',
		keyReplace: 'Replace',
		keyAdd: 'Add',
		keyHint: 'Paste it or drop the file. Without one, checkship uses its own SSH config.',
		chooseFile: 'Choose a file',
		address: 'Address',
		addressAuto: (host: string) => `\`*.${host}\`, checkship runs the proxy`,
		addressOwn: 'You route the traffic yourself.',
		overviewAddress: {
			root: (address: string) => `Applications open at \`${address}\`.`,
			none: 'Applications get no address from checkship. You route the traffic yourself.',
			set: 'Set an address'
		},
		proxies: {
			checkship: ['checkship does it', 'An address for each application.'],
			own: ['I do it myself', 'No proxy from checkship.']
		},
		root: 'Root address',
		rootHint: 'Every application gets a name in front of it.',
		/** The application is an example. */
		rootPreview: (address: string) => `**storefront** gets \`${address}\``,
		rootDns: (host: string) => `Point \`*.${host}\` to the server in your DNS.`,
		rootMade: {
			sslip:
				'sslip.io, a free service, finds the server from the IP address in the name. Not encrypted, so some browsers ask before they open it. Use your own domain for https.',
			localhost: 'Opens in a browser on this very machine only.'
		},
		/** The address of the target, and where checkship is opened. */
		elsewhere: (host: string, opened: string) =>
			`**Applications won't open from here.** They get names in front of \`${host}\`, but you opened checkship at \`${opened}\`.`,
		filledIn: (opened: string) =>
			`Filled in for you, because you opened checkship at \`${opened}\`. Change it if visitors use another one.`,
		openedAt: (opened: string) => `You opened checkship at \`${opened}\`.`,
		noDomain: 'No domain?',
		use: (address: string) => `Use ${address}`,
		reconfigures: 'Sets the target up again. Deployments wait meanwhile.',
		addressMoves:
			'Applications move there at once, and stop answering at the old address. Change it in their variables too, if they use it.',
		addressStarts: 'Applications that already run get their address when you deploy them again.',
		nameSaved: 'Name saved.',
		savedAgain: 'Saved. The target is being set up again.',
		cloudflare: {
			connected: (account: string, domains: number) =>
				`Connected to ${account}, ${domains === 1 ? '1 domain' : `${domains} domains`}`,
			show: 'Show',
			tunnel: 'Tunnel',
			healthy: (connections: number) =>
				`Healthy, ${connections === 1 ? '1 connection' : `${connections} connections`}`,
			degraded: 'Some connections are down',
			down: 'Not connected',
			noTunnel: 'None, visitors come through DNS records',
			may: 'The token may change',
			mayBoth: 'Tunnels and DNS records',
			mayDns: 'DNS records',
			domains: 'Domains',
			records: 'Records',
			none: 'None',
			disconnect: 'Disconnect',
			question: 'checkship removes the tunnel and the DNS records it made, and forgets the token.',
			affected: (domains: string) =>
				`Visitors of these domains get an error until you point them elsewhere: ${domains}.`,
			confirm: 'Disconnect Cloudflare',
			disconnecting: 'Disconnecting...',
			done: 'Cloudflare is disconnected.'
		},
		remove: {
			title: 'Delete this target',
			used: (count: number) =>
				count === 1 ? '1 application deploys here.' : `${count} applications deploy here.`,
			free: 'Nothing deploys here.',
			busy: 'Wait until it is set up.',
			inUse: 'An application deploys here now. Move it to another target first.',
			backups: 'This target keeps your backups. Choose another place for them first.',
			move: (count: number) =>
				`Move ${count === 1 ? 'this application' : 'these applications'} to another target first.`,
			alsoBackups: 'This target also keeps your backups.',
			backupStorage: 'Open the backup storage',
			remote: 'The proxy and networks that checkship made there are removed. The server stays.',
			local:
				'The proxy and networks that checkship made here are removed. This machine stays as it is.',
			confirm: 'Delete target',
			done: (name: string) => `${name} is deleted.`
		},
		create: {
			description: 'A machine with Docker for your applications.',
			steps: 'Steps',
			soFar: 'Your target so far',
			notYet: 'Not yet',
			remote: ['Another server', 'Linux with Docker, over SSH.'],
			local: ['This machine', 'Nothing to prepare.'],
			localTaken: (name: string) => `Already added as ${name}.`,
			hostHint: "A name or an IP address. It can't change later.",
			nameHint: 'Only for you. You can change it later.',
			then: [
				'checkship connects and prepares Docker',
				'It starts the proxy',
				'The target is ready, usually in under a minute'
			],
			submit: 'Create target'
		},
		problems: {
			noHost: 'Enter the name or IP address of the server.',
			badHost: 'Only the name or IP address, such as server.example.com.',
			knownHost: 'Another target already uses this server.',
			noUser: 'Enter a user.',
			badPort: 'From 1 to 65535.',
			badKey: 'This is not a private key. Paste the whole file, from its first line.',
			badUrl: 'Enter a full address, such as https://apps.example.com.',
			ipUrl: "Applications get a name in front of it, which an IP address can't have.",
			knownUrl: 'Another target uses this address.',
			noName: 'Give it a name.'
		}
	},
	registries: {
		title: 'Registries',
		add: 'New',
		description: 'Where checkship gets private images. Public ones need nothing here.',
		loading: 'Loading registries...',
		failed: "The registries didn't load",
		empty: 'Add a private registry',
		emptyReason: 'Only for private images. Public ones work without it.',
		newRegistry: 'New registry',
		notFound: 'Registry not found',
		all: 'All registries',
		signedInAs: (user: string) => `As ${user}`,
		noSignIn: 'No sign-in',
		other: 'Other',
		arrive: {
			title: 'How images arrive',
			private: 'Private registry',
			keeps: 'Keeps the images',
			signsIn: 'Signs in for you',
			signsInAs: (user: string) => `Signs in as ${user}`,
			noSignIn: 'Needs no sign-in',
			targets: 'Every target',
			pulls: 'Pulls and runs them'
		},
		addOne: 'Add one',
		settings: 'Settings',
		name: 'Name',
		namePlaceholder: 'Office registry',
		address: 'Address',
		signIn: 'Sign-in',
		signInSaved: (user: string) => `${user}, the token is saved and never shown`,
		signInNone: 'None',
		withToken: ['With a token', 'For private images.'],
		without: ['Without', 'Anyone may pull.', 'Removes the saved one.'],
		user: 'User name',
		token: 'Password or token',
		keepToken: 'Leave it empty to keep the saved one.',
		fromNextDeployment: 'Used from the next deployment on.',
		remove: {
			title: 'Delete this registry',
			description: 'Applications that already run keep running.',
			question: 'Deployments that need private images from it fail from now on.',
			confirm: 'Delete registry',
			done: (name: string) => `${name} is deleted.`
		},
		create: {
			description: 'Choose one and the rest fills in.',
			registry: 'Registry',
			needsSignIn: 'It needs a sign-in',
			submit: 'Create registry',
			done: 'Created. Deployments can use it now.',
			getToken: 'Get a token',
			open: (name: string) => `Open ${name}`,
			onlyReads: 'checkship only reads images, and never shows the token again.',
			onlyPublic: 'Only images that anyone may pull will work.'
		},
		kinds: {
			docker: {
				user: 'Your Docker user name.',
				steps: [
					'Open your access tokens',
					'Create one that can only read',
					'Copy it, it is shown once'
				]
			},
			github: {
				user: 'Your GitHub user name.',
				steps: [
					'Open your classic tokens',
					'Tick only `read:packages`',
					'Copy it, it is shown once'
				]
			},
			gitlab: {
				user: 'The user name of the deploy token.',
				steps: [
					'Open the settings of your project',
					'Add a deploy token with `read_registry`',
					'Copy its user name and token'
				]
			},
			quay: {
				user: 'The robot account, such as acme+deploy.',
				steps: [
					'Create a robot account',
					'Give it Read on your repositories',
					'Copy its name and token'
				]
			},
			other: {
				user: 'The user name this registry knows.',
				steps: ['Use the address you give to `docker login`', 'Prefer a token that can only read']
			}
		},
		problems: {
			noName: 'Give it a name.',
			badUrl: 'Enter a full address, such as https://registry.example.com.',
			knownUrl: 'This registry is already in the list.',
			noUser: 'Enter a user name.',
			noToken: 'Enter a password or a token.'
		}
	},
	jobs: {
		title: 'Jobs',
		queue: 'The queue',
		live: 'What checkship is doing now.',
		paused: 'Paused. Nothing moves on this page.',
		pause: 'Pause',
		resume: 'Resume',
		loading: 'Loading jobs...',
		failed: "The jobs didn't load",
		empty: 'The queue is empty',
		emptyReason: 'Everything is done. Deployments and backups show here while they run.',
		count: (count: number) => (count === 1 ? '1 job' : `${count} jobs`),
		more: (count: number) => `Show ${count} more`,
		loadingMore: 'Loading...',
		kinds: {
			deploy: 'Deployment',
			configure_target: 'Target setup',
			cleanup_app: 'Cleanup',
			delete_app: 'Application removal',
			cleanup_target: 'Target cleanup',
			delete_target: 'Target removal',
			backup_volumes: 'Volume backup',
			restore_volumes: 'Volume restore',
			store_backup: 'Copy of a backup',
			move_backups: 'Move of the backups',
			configure_storage: 'Backup storage setup',
			sync_cloudflare: 'Cloudflare update',
			disconnect_cloudflare: 'Cloudflare removal',
			other: 'Job'
		},
		states: { running: 'Running', failed: 'Trying again', waiting: 'Waiting' },
		numbers: { running: 'running', failed: 'trying again', waiting: 'waiting' },
		nothing: {
			running: 'nothing right now',
			failed: 'nothing failed',
			waiting: 'nothing waits'
		},
		oldest: (duration: string) => `oldest queued ${duration} ago`,
		nextTry: (duration: string) => `Next try in ${duration}`,
		tryingNow: 'Trying now',
		now: 'now',
		upNext: 'Up next',
		runningNow: 'Running now',
		thenThis: 'Then this one',
		done: 'This job is done',
		doneReason: 'It left the queue.',
		doneShort: 'Done',
		seeQueue: 'See the queue',
		open: {
			deployment: 'Open deployment',
			app: 'Open application',
			target: 'Open target',
			backups: 'Open backups'
		},
		cancel: 'Cancel job',
		cancelling: 'Cancelling...',
		cancelQuestion: (name: string) =>
			`**${name}** leaves the queue and won't run. What it already did stays.`,
		keep: 'Keep it',
		cancelled: (name: string) => `${name} left the queue.`,
		/** It finished, or started, while the question was open. */
		gone: 'It is not in the queue any more.',
		started: 'It has already started, so it can’t be stopped any more.',
		why: 'Why it failed',
		whyTarget: (target: string) => `${target} could not be set up, so nothing can run there.`,
		whyOther: 'checkship got this answer:',
		error: 'Error',
		copyError: 'Copy the error',
		retries: 'checkship tries again every 15 seconds.',
		fixFirst: (target: string) => `Fix ${target} first`,
		stands: 'Where it stands',
		mustFinish: 'Must finish first',
		thisJob: 'This job',
		setsUp: 'Sets it up',
		runsThere: 'Runs there',
		itsTarget: 'Its target',
		queued: 'queued',
		toNextTry: 'to the next try',
		ahead: 'ahead of it',
		aheadNone: 'starts when there is room',
		rules: 'Rules',
		rule: {
			keepsOrder: 'If it fails, later jobs of its group wait',
			waits: 'Runs after other jobs on the same resource',
			cancellable: 'You can cancel it while it waits',
			replaced: 'A newer request replaces it'
		},
		details: 'Technical details',
		group: 'Group',
		resource: 'Resource',
		data: 'Data',
		copyData: 'Copy the data'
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
