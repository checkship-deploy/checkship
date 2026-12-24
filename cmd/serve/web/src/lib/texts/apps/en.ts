export const apps = {
	title: 'Applications',
	all: 'All applications',
	add: 'New application',
	addMenu: {
		template: 'From a template',
		templateNote: 'Ready-made, such as PostgreSQL or Gitea',
		own: 'Your own',
		ownNote: 'From Git, a compose file or an archive'
	},
	counts: {
		failed: (count: number) => `${count} failed`,
		queued: (count: number) => `${count} in the queue`
	},
	loading: 'Loading applications...',
	failed: "The applications didn't load",
	failedReason: "checkship didn't answer. Your applications keep running.",
	empty: 'Create your first application',
	emptyReason: 'Something you want to run on your server: your own code, or a ready-made template.',
	quickstart: 'Read the quickstart',
	search: 'Search applications',
	searchHint: 'Search',
	target: 'Target',
	allTargets: 'All targets',
	noMatch: 'No application matches.',
	clear: 'Clear filters',
	columns: {
		name: 'Application',
		last: 'Last 12',
		actions: 'Actions'
	},
	row: {
		deleting: 'Being deleted',
		noPage: 'No web page',
		noAddress: 'No address yet',
		nothing: 'Nothing yet',
		isLive: (number: number) => `#${number} is live`,
		stillLive: (number: number) => `#${number} is still live`,
		is: {
			succeeded: (number: number) => `#${number} is live`,
			failed: (number: number) => `#${number} failed`,
			running: (number: number) => `#${number} is deploying`,
			waiting: (number: number) => `#${number} waits`,
			cancelled: (number: number) => `#${number} was cancelled`
		}
	},
	/** The state of a deployment in one word. */
	states: {
		succeeded: 'Succeeded',
		failed: 'Failed',
		running: 'Deploying',
		waiting: 'Waiting',
		cancelled: 'Cancelled'
	},
	menu: {
		deploy: 'New deployment',
		logs: 'Logs',
		settings: 'Settings',
		access: 'Sign-in and connection',
		copyAddress: 'Copy address',
		copied: 'Address copied.',
		refused: (address: string) => `Your browser didn’t allow the copy. The address is ${address}.`
	},
	remove: {
		question: (name: string) =>
			`Deletes every container, network and volume of **${name}**, in production and staging, with its deployments and logs. This can’t be undone.`,
		confirm: 'Delete application',
		backup: 'Back up volumes first',
		withBackup:
			'The backups stay under Backups after the application is gone. If a backup fails, nothing is deleted.',
		withoutBackup: 'The volumes are deleted with no copy.',
		done: (name: string) => `${name} is deleted.`,
		busy: 'A deployment still runs. Wait until it is done, or cancel it.'
	},
	/** Beside the button of a form when nothing was saved. */
	notSaved: {
		offline:
			'**Not saved.** checkship didn’t answer. What you entered is still here, so you can try again.',
		failed: '**Not saved.** Something went wrong on the server. Its logs have the details.',
		refused: (code: string) => `**Not saved.** The server refused it: \`${code}\`.`
	},

	backups: {
		title: 'Backups',
		upload: 'Upload',
		all: 'All backups',
		loading: 'Loading backups...',
		inUse: (count: number) => `${count} in use`,
		none: 'No backups yet.',
		more: 'Show more',
		shown: (shown: number, all: number) => `${shown} of ${all}`,
		volumes: (count: number) => (count === 1 ? '1 volume' : `${count} volumes`),
		files: (count: string, isOne: boolean) => `${count} ${isOne ? 'file' : 'files'}`,
		/** What started it. */
		triggers: {
			manual: 'Made by hand',
			upload: 'Uploaded',
			before_restore: 'Before a restore',
			before_delete: 'Before a delete',
			before_target_change: 'Before a target change'
		},
		states: {
			saved: 'Saved',
			onlyHere: 'Only on this server',
			onlyStored: 'Only on the storage',
			waiting: 'Waiting',
			copying: 'Copying',
			failed: 'Failed'
		},
		failed: 'The backups didn’t load',
		failedReason: 'checkship didn’t answer. Your backups are still there.',
		noVolumes: 'No volumes to back up',
		noVolumesReason:
			'This application keeps nothing on disk. Name a volume in its compose file and it shows here.',
		openCompose: 'Open the compose file',
		what: 'What this application keeps on disk. A backup copies it into one file.',
		backUp: 'Back up now',
		numbers: {
			last: 'last good one',
			backups: (count: number): string => (count === 1 ? 'backup' : 'backups'),
			failed: (count: number) => `${count} failed`,
			worked: 'worked',
			stored: 'on the storage',
			local: 'on this server',
			onlyLocal: (size: string) => `${size} only on this server`
		},
		onDisk: 'On disk now',
		reading: 'Reading the volumes...',
		unreachable: (target: string) =>
			`${target} didn’t answer, so its volumes can’t be shown. Backups you already have are safe.`,
		nothingHere: (environment: string) => `Nothing on ${environment} keeps data in a volume.`,
		usedBy: (services: string) => `used by ${services}`,
		backedUp: 'Backed up',
		never: 'Never backed up',
		lastBackup: 'last backup',
		neverBefore: 'never backed up',
		/** What a backup doesn't hold. */
		notIn: (path: string, service: string) => `**Not in backups:** ${path} of ${service}.`,
		skipped: {
			bind: 'It is a folder of the server, not a volume. Name a volume in the compose file to include it.',
			anonymous: 'Its volume has no name. Give it one in the compose file to include it.',
			external: 'It is an external volume, made outside of checkship.'
		},
		chart: {
			title: 'Last 30 days',
			show: 'What to show',
			byDay: 'Backups for each day',
			saved: 'Saved',
			failed: 'Failed',
			savedOnes: (count: number) => `${count} saved`,
			noneThatDay: 'no backup',
			room: 'Room used',
			roomByDay: 'Room used on each day',
			keptInAll: 'Kept in all'
		},
		weeks: {
			title: 'The last 13 weeks',
			label: (days: number) => `${days} of the last 91 days have a backup`,
			saved: 'Saved',
			oneFailed: 'One failed',
			why: 'What started them'
		},
		// One backup
		notFound: 'Backup not found',
		notFoundReason: 'It was deleted.',
		notLoaded: 'This backup didn’t load',
		restore: 'Restore',
		download: 'Download',
		tryAgain: 'Try again',
		trying: 'Starting...',
		remove: {
			ask: 'Delete',
			question: 'Deletes the file here and on the storage. This can’t be undone.',
			confirm: 'Delete backup',
			done: 'The backup is deleted.'
		},
		wrong: 'What went wrong',
		onlyHere: (reason: string) => `It is only on this server. ${reason}`,
		sendAgain: 'Send it again',
		sending: 'Sending...',
		sent: 'It is on its way to the storage.',
		way: {
			title: 'Its way',
			copied: 'Copied',
			meanwhile: 'Containers wait meanwhile',
			whileRunning: 'While the application runs',
			stopped: 'Stopped here',
			notYet: 'Not started yet',
			stored: 'On the storage',
			notStored: 'Not on the storage',
			second: 'A second copy',
			kept: 'Kept on this server',
			keptNote: 'No storage is set up',
			removed: 'Its copy on this server was removed after the upload, as set for the storage.'
		},
		holds: 'What it holds',
		leftOut: 'Left out',
		restoredTo: 'Restored to',
		neverRestored: 'Never restored.',
		restoreStates: {
			pending: 'Waiting',
			running: 'Restoring',
			succeeded: 'Restored',
			failed: 'Failed'
		},
		deletedApp: 'deleted',
		details: {
			title: 'Technical details',
			by: 'By',
			from: 'From',
			requested: 'Requested',
			finished: 'Copied',
			kept: 'Kept',
			both: 'On this server and on the storage',
			local: 'On this server',
			stored: 'On the storage',
			checksum: 'the checksum',
			code: 'Error code'
		},
		/** What the server says, by its code. Other codes are shown as they are. */
		errors: {
			storage_not_ready: 'The storage is not ready yet. Try again in a moment.',
			storage_unreachable: 'The storage can’t be reached. Check its address, keys and bucket.',
			backup_store_failed:
				'The storage did not take the file. Check its bucket and the rights of its keys.',
			backup_not_finished: 'This backup is still being copied. Wait until it is saved.',
			backup_not_restorable: 'This backup failed, so there is nothing to restore.',
			backup_not_retryable: 'Only a failed backup can be tried again.',
			volume_not_found: 'One of these volumes is not there any more.',
			no_volumes: 'This environment has no named volumes.',
			checksum_mismatch: 'The file changed since it was saved. Nothing was replaced.',
			volume_copy_failed:
				'A volume could not be copied. Check that the disk of its target has room left.',
			helper_image_pull_failed:
				'The target could not download the small image that copies volumes. Check its internet access.',
			target_connect_failed: 'The target did not answer. Check that it is on and that Docker runs.',
			server_reset: 'checkship restarted meanwhile. Try again.',
			app_cleanup_requested: 'This application is being deleted.',
			target_cleanup_requested: 'Its target is being deleted.'
		} as Record<string, string>,
		otherError: (code: string) => `The server answered ${code}.`,
		// Making one
		make: {
			what: 'Copies the volumes you tick into one file.',
			nothing: (environment: string) => `Nothing to back up on ${environment}.`,
			stop: 'Stop the containers while copying',
			stopped: 'The safe way for databases. The application is away until the copy is done.',
			notStopped:
				'The application stays up, but a file that changes during the copy can be saved half-written. That can damage a database.',
			submit: (volumes: string) => `Back up ${volumes}`,
			where: 'Where it goes',
			thisServer: 'This server',
			builtin: (target: string) => `The storage of checkship on ${target}`,
			external: 'Your storage',
			bucket: (name: string) => `Your storage, bucket ${name}`,
			change: 'Change the storage'
		},
		uploadPage: {
			title: 'Upload a backup',
			what: 'A file checkship made, here or on another server.',
			file: 'a checkship backup',
			asWritten: 'As written in the file',
			submit: 'Upload backup',
			sending: 'Uploading...',
			added: 'Added.',
			noFile: 'Choose the file of a backup.',
			notBackup: 'This is not a checkship backup. Choose a .tar.gz file that checkship made.',
			tooLarge: 'This file is larger than the server accepts (BACKUPS_MAX_UPLOAD_SIZE).'
		},
		restorePage: {
			from: (date: string, size: string) => `The backup of ${date}, ${size}.`,
			into: 'Into',
			same: 'The same place it came from.',
			other: 'Another place. Volumes are matched by their name in the compose file.',
			replaces: 'replaces what is there',
			isNew: 'new here',
			snapshot: 'Back up the current data first',
			noSnapshot: 'Without it there is no way back.',
			plan: 'What will happen',
			steps: {
				check: 'Check the file',
				checksum: 'Its checksum',
				snapshot: 'Back up what is there',
				goBack: 'So you can go back',
				stop: 'Stop',
				whatUses: 'What uses them',
				replace: 'Replace',
				nothing: 'Nothing',
				start: 'Start again'
			},
			waits:
				'It waits for a deployment that runs there. The containers that use these volumes are stopped meanwhile.',
			submit: (volumes: string) => `Restore ${volumes}`,
			question: (volumes: string, app: string, environment: string) =>
				`Replaces **${volumes}** of ${app} in ${environment}.`,
			backedUpFirst: 'What is there now is backed up first.',
			lost: 'What is there now is lost for good.',
			confirm: 'Replace them',
			started: 'The restore has started.'
		}
	},

	settings: {
		general: 'General',
		name: 'Name',
		nameFixed: (name: string) => `**${name}**. It is part of the address, so it can’t change.`,
		withToken: 'with a token',
		noGit: 'Not used. You deploy files or archives.',
		removesGit: 'Saving removes the repository and its token. Past deployments stay.',
		saved: 'Saved.',
		redeploying: 'Saved. It is redeployed with the change.',
		environments: {
			production: 'What your visitors use.',
			staging: 'To try things first.'
		},
		target: 'Target',
		runsOn: 'Runs on',
		moves: (from: string, to: string) =>
			`checkship removes this environment from **${from}** and deploys it on **${to}**. Its address changes.`,
		moveVolumes: 'Move the volumes too',
		volumesMove:
			'They are backed up, then restored on the new target. The application is away meanwhile.',
		volumesStay:
			'The new target starts with empty volumes. The old ones are still backed up before they are removed.',
		saveAndMove: 'Save and move',
		variables: 'Variables',
		variablesOf: (count: string, services: string) => `${count} for ${services}`,
		none: 'None',
		open: 'Open',
		domains: 'Domains',
		noDomains: 'Only the address checkship gives it',
		remove: 'Delete this application',
		removes: 'Both environments, with their volumes, deployments and logs.'
	},
	variablesPage: {
		title: (environment: string) => `Variables, ${environment}`,
		redeploys:
			'They win over what the compose file says. Saving redeploys this environment with them.',
		later: 'They win over what the compose file says. The first deployment uses them.',
		known: (services: string) => `Services of the last deployment: ${services}`,
		save: 'Save variables',
		saveAndRedeploy: 'Save and redeploy',
		notYet: 'Not saved yet'
	},
	domainsPage: {
		title: (environment: string) => `Domains, ${environment}`,
		what: 'Your own names for this application. The address checkship gives it keeps working.',
		ownProxy: {
			title: 'Not on this target',
			reason: (target: string) =>
				`**${target}** uses your own proxy, so checkship can’t send a domain to this application. Add the domain in your proxy, or give the target an address so checkship runs one.`,
			open: 'Open the target'
		},
		refused: (count: number) =>
			`**Nothing was saved:** ${count === 1 ? '1 domain needs' : `${count} domains need`} a change. The reason is under each one.`,
		which: 'Which service answers',
		neverDeployed:
			'Not deployed here yet, so checkship doesn’t know its services. Deploy once first, or name a service below.',
		port: (port: number) => `Port ${port}, also at`,
		notDeployed: 'Not deployed yet. If it opens no web port, its domains are ignored.',
		main: 'Main service: it has the short address.',
		mainDomain: 'Main',
		addTo: (service: string) => `Add a domain to ${service}`,
		add: 'Add',
		remove: (domain: string) => `Remove ${domain}`,
		removed: (domain: string) =>
			`**${domain}** is removed once you save. Delete its DNS record at your provider too, so the name doesn’t keep pointing at this server.`,
		other: 'Another service',
		otherHint: 'Its name as in the compose file.',
		otherName: 'Name of the service',
		addService: 'Add service',
		checkAgain: 'Check again',
		checking: 'Checking...',
		checkFailed: 'The domains couldn’t be checked. Try again in a moment.',
		save: 'Save and redeploy',
		saveOnly: 'Save domains',
		saving: (environment: string) =>
			`Saving redeploys ${environment}. Check DNS first: Let’s Encrypt allows 5 failed tries per domain per hour.`,
		/** What is wrong with a name, as typed or as the server says. */
		problems: {
			required: 'Enter a domain, such as shop.example.com.',
			notAName: 'Only the domain: no https://, port or path.',
			wildcard: 'Wildcards such as *.example.com don’t work yet. Add each name.',
			ip: 'An IP address is not a domain.',
			invalid: 'This is not a valid domain name.',
			twice: 'It is already in this list.',
			tooMany: 'That is too many: 20 for a service, 50 for an environment.',
			ofTarget:
				'Names under the address of the target are given by checkship. Use a domain outside of it.',
			own: 'This is checkship’s own address.',
			used: 'Another application uses it. A domain can serve one application only.',
			needsProxy: 'Its target has no address of its own, so checkship can’t send a domain there.'
		},
		usedBy: (app: string) =>
			`The application ${app} uses it. A domain can serve one application only.`,
		serviceProblems: {
			noService: 'Enter the name of the service.',
			badService: 'Letters, digits, dots, - and _ only.',
			listed: 'It is already listed above.'
		},
		/** The state of a domain, and what to do about it. */
		states: {
			unchecked: 'Not checked yet',
			points_here: 'Points here',
			certificate_ok: 'Works, with HTTPS',
			behind_cloudflare: 'Behind Cloudflare',
			no_record: 'No DNS record',
			points_elsewhere: 'Points to another server',
			unknown: 'DNS not checked',
			default_certificate: 'Certificate not ready',
			caa_blocks: 'CAA blocks the certificate',
			unreachable: 'No answer on port 443'
		},
		hints: {
			unchecked: 'It is checked once you save.',
			points_here: 'Visitors reach this target. Ready to save.',
			certificate_ok: 'The certificate comes from Let’s Encrypt and renews itself.',
			behind_cloudflare:
				'Expected with Cloudflare. If you set its record by hand, use the mode Full (strict) there.',
			no_record: 'Create the record below, then check again.',
			points_elsewhere: 'Change the record as below, then check again.',
			unknown: 'DNS did not answer. Check again in a moment.',
			default_certificate: 'Visit it once, then check again.',
			caa_blocks: 'A CAA record allows only other authorities. Add one for letsencrypt.org.',
			unreachable: 'Open the port in the firewall of the target.'
		},
		elsewhere: (found: string, here: string) =>
			`DNS says ${found}, this target is ${here}. Change the record as below.`,
		caaAllows: (issuers: string) =>
			`A CAA record allows only ${issuers}. Add one for letsencrypt.org.`,
		records: {
			title: 'Create these at your DNS provider',
			name: 'Name',
			type: 'Type',
			value: 'Value',
			copy: 'Copy',
			copyThis: (type: string, domain: string) => `the ${type} value for ${domain}`,
			unknown: 'The address of the target',
			hint: 'A name such as shop.example.com points at the address checkship gave the service. A bare name such as example.com can’t, so it gets the addresses of the server. A change can take some minutes to show.',
			cloudflare: 'Do it with Cloudflare'
		},
		how: {
			title: 'How it works, and what each state means',
			steps: (environment: string) => [
				'Add the domain under the service that should answer it.',
				'Create the record shown here at your DNS provider. The state turns to Points here.',
				`Save. ${environment} is redeployed with it, and HTTPS comes on the first visit.`
			]
		}
	},
	cloudflare: {
		title: 'With Cloudflare',
		myself: 'Do it myself',
		give: 'Give checkship a token',
		giveHint:
			'Cloudflare opens with the right permissions already chosen. Create the token, copy it and paste it here.',
		tokenName: (target: string) => `checkship, ${target}`,
		open: 'Open Cloudflare',
		token: 'Cloudflare API token',
		tokenHint:
			'It stays on this server, is only sent to Cloudflare and is never shown again. You can revoke it at Cloudflare any time.',
		connect: 'Connect',
		connecting: 'Connecting...',
		keepToken: 'Keep the current token',
		connected: (account: string, zones: string) =>
			`Connected to ${account}.${zones && ` It can manage ${zones}.`}`,
		anotherToken: 'Use another token',
		way: 'How should visitors reach this target?',
		tunnel: 'Tunnel',
		dns: 'DNS record',
		recommended: 'recommended here',
		tunnelHint: 'For a machine the internet can’t reach, such as one at home. No open port needed.',
		tunnelNotAllowed: 'Not with this token yet.',
		dnsHint:
			'For a server with a public address and ports 80 and 443 open. HTTPS comes from Let’s Encrypt.',
		throughTunnel: 'Through a tunnel',
		withRecord: 'With a DNS record',
		changeWay: 'Change it',
		savesFirst:
			'The domains are saved first. checkship only touches the records it makes, and asks before it replaces one of yours.',
		setUp: 'Set up and redeploy',
		settingUp: 'Setting up...',
		sets: 'checkship sets it up',
		firstTime: 'The first time it can take a minute or two.',
		tasks: {
			tunnel: 'Tunnel ready',
			routes: 'Routes added',
			records: 'DNS records set',
			connector: 'Connector running',
			cleanup: 'Old records removed'
		},
		live: 'is live. Cloudflare may take a minute to answer everywhere.',
		outside: (domains: string) =>
			`**Not in this Cloudflare account: ${domains}.** checkship leaves it alone. Set it up by hand, or use a token of the account that has it.`,
		problems: {
			empty: 'Paste the token first.',
			cloudflare_token_invalid:
				'This doesn’t look like a Cloudflare token. Copy the whole token Cloudflare shows once it is created.',
			cloudflare_token_refused:
				'Cloudflare refused this token. It may be expired, revoked or limited to other IP addresses.',
			cloudflare_unavailable: 'Cloudflare couldn’t be reached. Try again in a moment.',
			cloudflare_tunnel_not_allowed: 'This token can’t make tunnels.',
			cloudflare_not_connected:
				'This target is not connected to Cloudflare any more. Paste a token.',
			cloudflare_automatic_proxy_only:
				'This target uses your own proxy, so checkship can’t set Cloudflare up for it.'
		},
		missing: (permission: string) => `**The token is missing the permission ${permission}.**`,
		said: (answer: string) => `Cloudflare said: “${answer}”.`,
		fixToken: {
			open: 'Open My Profile, API Tokens',
			add: (permission: string) => `Edit this token and add ${permission}.`,
			retry: 'The token stays the same. Come back here and try again.'
		},
		recordName: 'Name',
		conflict: {
			exists: (domain: string, record: string) =>
				`**${domain} already has a record** checkship didn’t create: ${record}. Keep it if something else uses it.`,
			readOnly: (domain: string) =>
				`**${domain} needs a record.** This token can only read DNS, so add it by hand as below, or add DNS: Edit to the token.`,
			replace: 'Replace it',
			replacing: 'Replacing...',
			keep: 'Keep it',
			kept: (domain: string) =>
				`${domain} keeps its record and was taken off this list. Save to finish.`,
			byHand: 'Do it by hand instead',
			onCloudflare: 'By hand, on Cloudflare',
			open: (zone: string) => `Open the DNS records of ${zone}`,
			remove: (type: string, name: string) =>
				`Delete the ${type} record named **${name}**. If its value is 100::, it stands for no server: a redirect or a Worker may use it, so keep it and take another domain.`,
			add: 'Add one like this:',
			itself: 'the domain itself',
			target: 'Target',
			theTarget: 'the target',
			proxied: 'On, orange cloud',
			notProxied: 'Off, grey cloud',
			check: 'Check the record'
		},
		inPlace: (domains: string) =>
			`${domains}: the record is in place. checkship looks after it from now on.`
	},

	create: {
		crumb: 'New',
		description: 'Give it a name and a place to run. You deploy it in the next step.',
		noTarget: '**There is no target yet.** An application needs a machine to run on.',
		newTarget: 'New target',
		name: 'Name',
		nameHint: 'It becomes part of the address and can’t change later.',
		runsOn: (environment: string) => `${environment} runs on`,
		ownProxy: 'your own proxy',
		usesGit: 'Its code is in Git',
		withoutGit: 'Without Git you deploy a compose file or an archive.',
		repository: 'Repository address',
		token: 'Access token',
		tokenHint: 'Only for private repositories. How to get one:',
		tokenKept: 'A token is saved. Leave this empty to keep it.',
		tokenRemove: 'Remove the saved token',
		tokenRemoved: 'The saved token is removed when you save.',
		tokenKeep: 'Keep it',
		submit: 'Create application',
		created: 'Created. It has nothing to run yet.',
		addresses: 'Its addresses',
		addressName: 'name',
		inOwnProxy: 'Set in your own proxy',
		/** Before the name of an example address. */
		others:
			'The first service that opens a port gets this address. The others put their name in front, such as',
		problems: {
			noName: 'Give it a name.',
			badName: 'Only small letters, digits, - and _.',
			staging: 'It can’t end in -staging: checkship adds that itself.',
			taken: (target: string) => `An application on ${target} already has this name.`,
			noRepository: 'Enter the address of the repository.',
			badRepository: 'Enter the full address, such as https://github.com/you/project.git.'
		}
	},
	variables: {
		title: 'Variables',
		service: 'Service',
		serviceHint: 'Name in the compose file',
		remove: (service: string) => `Remove ${service}`,
		none: 'None. The services use what the compose file says.',
		add: 'Add a service',
		readFile: 'Read a .env file',
		orDrop: 'or drop it here',
		count: (count: number) => (count === 1 ? '1 variable' : `${count} variables`),
		stray: (line: number) => `Line ${line} is not NAME=value, so it is left out.`,
		problems: {
			unnamed: 'Name the service, as in the compose file.',
			repeated: 'This service is already above. Put its variables together.'
		}
	},
	compose: {
		problems: {
			empty: 'Write a compose file.',
			tabs: 'YAML doesn’t allow tabs. Use spaces.',
			noServices: 'It needs a “services:” line with at least one service.'
		}
	},

	templates: {
		title: 'Templates',
		description: (count: number) => `${count} ready-made applications, deployed in one step.`,
		all: 'All templates',
		search: 'Search templates',
		category: 'Category',
		allCategories: 'All categories',
		categories: {
			monitoring: 'Monitoring',
			notes: 'Notes',
			developer: 'Developer tools',
			security: 'Security',
			notifications: 'Notifications',
			database: 'Databases and caches',
			email: 'E-mail',
			search: 'Search',
			storage: 'File storage',
			messaging: 'Messaging',
			auth: 'Sign-in and users',
			backend: 'Backends and APIs'
		},
		noMatch: 'No template matches.',
		columns: {
			name: 'Name',
			purpose: 'What it does',
			setup: 'Setup'
		},
		ready: 'Ready to deploy',
		needsSetup: 'Needs setup',
		logos: 'Logos belong to their projects and only show which application it is.',
		logo: (credit: string) => `Logo: ${credit}`,
		website: 'Website',
		where: 'Where it runs',
		willBeAt: 'It will be at',
		noPage: 'It has no web page. Your applications connect to it.',
		needsHttps: (name: string) =>
			`**${name} needs HTTPS.** This target uses http, so its sign-in won’t work. Choose another target.`,
		fill: 'Fill these in',
		firstStart: (name: string) => `${name} reads these when it first starts`,
		generate: 'Generate',
		generateAgain: (label: string) => `Make a new one: ${label}`,
		ownProxy: 'This target uses your own proxy. Type the address it will answer at.',
		filled: 'Filled in for you',
		asVariables: 'Saved as variables, you can change them later',
		signIn: 'How you sign in',
		typedAbove: 'What you enter above',
		findAgain: 'You find this again on the application’s page.',
		onlyFirst: (name: string) => `${name} reads it only on its first start.`,
		connect: 'From your other applications',
		address: 'Address',
		connection: 'Connection string',
		connectHint: (target: string) => `Works for applications on ${target} that open a port.`,
		compose: 'Compose file',
		edited: 'edited',
		sent: 'What is sent to the target',
		restore: 'Use the template’s file again',
		after: 'After it is deployed',
		deploy: 'Deploy',
		reasons: {
			name: 'Fix the name to deploy.',
			empty: (count: number) =>
				`Fill in ${count === 1 ? '1 setting' : `${count} settings`} to deploy.`,
			wrong: 'Fix the marked settings to deploy.',
			compose: 'Fix the compose file to deploy.'
		},
		problems: {
			required: 'Needed.',
			tooShort: (length: number) => `Use at least ${length} characters.`,
			email: 'Enter an email address, such as you@example.com.',
			address: 'Enter the full address, with https://.'
		},
		notQueued: (name: string) =>
			`**${name} was created, but its first deployment could not be queued.** Deploy it from here.`
	},

	page: {
		loading: 'Loading the application...',
		failed: "The application didn't load",
		failedReason: "checkship didn't answer. The application keeps running.",
		notFound: 'Application not found',
		notFoundReason: 'It was deleted, or the address is wrong.',
		tabs: {
			overview: 'Overview',
			deployments: 'Deployments',
			compose: 'Compose file',
			logs: 'Logs',
			backups: 'Backups',
			edit: 'Settings'
		},
		visit: 'Visit',
		visitSite: 'Visit the site',
		deleting: 'Deleting',
		never: 'Never deployed',
		/** The state of each environment, in the header. */
		line: {
			succeeded: (environment: string, number: number) => `${environment} #${number} is live`,
			running: (environment: string, number: number) =>
				`#${number} is deploying to ${environment.toLowerCase()}`,
			waiting: (environment: string, number: number) =>
				`#${number} waits for ${environment.toLowerCase()}`,
			cancelled: (environment: string, number: number) => `${environment} #${number} was cancelled`,
			failed: (environment: string, number: number) => `${environment} #${number} failed`
		},
		gone: {
			title: 'It is being deleted',
			reason:
				'checkship removes its containers, networks and volumes from every target. Then it leaves the list. If you asked for a backup, that comes first.'
		},
		first: {
			title: 'Make the first deployment',
			reason: 'checkship builds it, starts it on its target and gives it an address.'
		}
	},
	deploy: {
		title: 'Deploy',
		latest: (branch: string, environment: string) => `Latest of ${branch} to ${environment}`,
		otherSource: 'Another branch, file or archive',
		fileOrArchive: 'A compose file or an archive',
		redeployNumber: (environment: string, number: number) => `Redeploy ${environment} #${number}`,
		redeploy: 'Redeploy',
		promote: 'Promote to production',
		promoting: 'Promoting...',
		sending: 'Sending...',
		notNow: 'Not now',
		/** Before and after what it was made from. */
		again: (number: number, environment: string) =>
			`Deploys **#${number}** again to ${environment}, from the same source:`,
		toProduction: (number: number) =>
			`Deploys **#${number}** again, to production, from the same source.`,
		insteadOf: (number: number) => `Visitors then get it instead of #${number}.`,
		waits: (number: number) => `It waits until #${number} is done.`,
		refusals: {
			branch: 'This branch is not in the repository.',
			remote: 'The repository can’t be reached. Check its address and token in Settings.',
			source: 'This one can’t be deployed again there.',
			noGit: 'This application has no Git repository. Add it in Settings.'
		}
	},

	/** The names of pages below those of the tabs, in the header. */
	crumbs: {
		new: 'New',
		variables: 'Variables',
		domains: 'Domains',
		newBackup: 'Back up now',
		upload: 'Upload',
		backup: 'Backup',
		restore: 'Restore'
	},

	/** The first page of one application. */
	overview: {
		now: {
			running: (number: number, environment: string) =>
				`**#${number}** is deploying to ${environment}.`,
			waiting: (number: number, environment: string) =>
				`**#${number}** waits for its turn in ${environment}.`,
			failed: (number: number) => `**#${number} failed.**`,
			keep: (number: number) => `Visitors keep getting #${number} until it is ready.`,
			still: (number: number) => `Visitors still get #${number}.`,
			follow: 'Follow the log',
			seeWhy: 'See why'
		},
		live: 'Live',
		/** After the number of the last one, when visitors get an older one. */
		last: {
			failed: (live: number) => `failed. Visitors still get #${live}.`,
			running: (live: number) => `is on its way. Visitors get #${live} until it is ready.`,
			waiting: () => 'waits for its turn.',
			cancelled: () => 'was cancelled.'
		},
		nothing: {
			production: 'Nothing here yet. Deploy when a version is ready for your visitors.',
			staging: 'Nothing here yet. Try a change here before your visitors see it.'
		},
		deployTo: (environment: string) => `Deploy to ${environment}`,
		facts: {
			address: 'Address',
			also: 'Also at',
			outside: 'From outside',
			inside: 'From your applications',
			target: 'Target',
			source: 'Source',
			deployed: 'Deployed',
			by: 'By',
			last: 'Last 20'
		},
		noAddress: 'None, no service opens a port',
		ownProxy: 'In your own proxy',
		took: (time: string) => `took ${time}`,
		deletedTarget: 'Deleted target',
		/** Why there is something to promote, or not. */
		promote: {
			soon: (number: number) => `#${number} can be promoted once it is live.`,
			failed: (number: number) => `#${number} failed, so there is nothing new to promote.`,
			first: 'Production has nothing yet. Promote it when it is ready.',
			newer: (number: number) => `Newer than production, which has #${number}.`,
			same: (number: number) => `Production runs the same version, as #${number}.`,
			older: (number: number) => `Production is newer, with #${number}.`
		},
		logs: 'Logs',
		services: {
			title: 'Services',
			name: 'Name',
			actions: 'Actions',
			notDeployed: 'Not deployed',
			notPublic: 'Not public',
			default: 'Default',
			copyAddress: (environment: string) => `Copy address, ${environment}`,
			copyImage: 'Copy image name',
			copied: (value: string) => `Copied: ${value}`,
			refused: (value: string) => `Your browser didn’t allow the copy. It is: ${value}`
		},
		numbers: {
			deployments: (count: number): string => (count === 1 ? 'deployment' : 'deployments'),
			worked: 'worked',
			usual: 'usual deploy time',
			recovery: 'from a failure to a success',
			noRecovery: 'failure to recover from',
			none: 'None',
			before: (value: string) => `${value} the 30 days before`,
			period: 'in 30 days',
			failed: 'The figures didn’t load. The rest of the page is up to date.'
		},
		latest: 'Latest deployments',
		seeAll: 'See all',
		noGit: 'No Git repository',
		created: 'Created',
		createdBy: (person: string) => `by ${person}`
	},
	access: {
		title: 'Sign-in and connection',
		notYet: (environment: string) =>
			`Not deployed to ${environment} yet. It will start with these.`,
		open: 'Open it',
		inside: 'From your applications',
		connection: 'Connection string',
		outside: 'From outside the target',
		nothing: 'Nothing to enter from checkship.',
		unknown:
			'checkship doesn’t recognise this application as a template, so it can’t show a user name or password. If it has one, it is in its compose file or variables.',
		firewall: 'The outside address works if its port is open in the firewall of the target.',
		firstStart: (name: string) =>
			`${name} reads these only on its first start. To change them later, do it in ${name}.`,
		edit: 'Edit the variables'
	},

	deployments: {
		title: 'Deployments',
		add: 'New',
		create: 'New deployment',
		all: 'All deployments',
		choose: 'Choose one to see its log and its source.',
		count: (count: number) => (count === 1 ? '1 deployment' : `${count} deployments`),
		loading: 'Loading deployments...',
		failed: "The deployments didn't load",
		empty: 'No deployments yet',
		emptyReason: 'Each one keeps its log and its source here, so you can go back to it.',
		search: 'Search by number, branch or commit',
		searchHint: 'Number, branch, commit',
		environment: 'Environment',
		both: 'Both',
		state: 'State',
		states: {
			any: 'Any state',
			succeeded: 'Succeeded',
			failed: 'Failed or cancelled',
			running: 'Deploying',
			waiting: 'Waiting'
		},
		noMatch: 'No deployment matches.',
		more: 'Show more',
		loadingMore: 'Loading...',
		shown: (count: number, all: number) => `${count} of ${all}`,
		live: 'Live',
		liveNow: 'Live now',
		nothing: 'Nothing yet',
		sources: {
			raw: 'Compose file',
			archive: 'Archive'
		},
		notFound: 'Deployment not found',
		notFoundReason: (app: string, number: string) => `${app} has no deployment #${number}.`
	},
	deployment: {
		loading: 'Loading the deployment...',
		failed: "The deployment didn't load",
		queued: 'queued',
		waited: 'waited',
		ran: 'ran',
		soFar: 'so far',
		ended: (time: string) => `ended ${time}`,
		copyLink: (number: number) => `Copy the link to #${number}`,
		cancel: 'Cancel',
		cancelConfirm: 'Cancel deployment',
		cancelling: 'Cancelling...',
		keep: 'Keep it',
		cancelWaiting: (number: number) =>
			`**#${number}** has not started. It won’t run, and the next ones go on as usual.`,
		cancelRunning: (number: number, environment: string) =>
			`**#${number}** stops where it is. If containers were already being replaced, ${environment} may be left half updated.`,
		goBack: (number: number) => `Redeploy #${number} to go back.`,
		tooLate: (number: number) =>
			`#${number} has already finished, so it can no longer be cancelled. Nothing was stopped.`,
		notLive: (number: number) => `#${number} came after it and is not live.`,
		older: (environment: string) =>
			`This is an older one. ${environment} has moved on, its addresses may have changed.`,
		goTo: (number: number) => `Go to #${number}`,
		wrong: 'What went wrong',
		error: 'The error',
		copyError: 'Copy the error',
		wasCancelled: 'It was cancelled',
		cancelledRunning:
			'It was stopped while it ran. If something looks half updated, redeploy the one before it.',
		cancelledWaiting: 'It was cancelled before it started. Nothing changed on the target.',
		/** Why it failed, and what to look at. */
		failures: {
			build: [
				'The code did not build.',
				'The last lines of the log name the step and the file',
				'Fix it, then deploy the new version'
			],
			image: [
				'An image could not be pulled.',
				'The name and the tag exist in the registry',
				'If it is private, its registry is added under Registries'
			],
			start: [
				'Docker could not build or start it.',
				'The last lines of the log say what Docker answered',
				'A port of the target can be used by one service at a time'
			],
			clone: [
				'The repository could not be read.',
				'The address is right and the branch still exists',
				'If it is private, the token in Settings still works'
			],
			commit: [
				'This commit is not in the branch.',
				'It was pushed, and not replaced by a later push'
			],
			checkout: [
				'The code of this commit could not be read.',
				'The last lines of the log say why',
				'The server that runs checkship has free disk space'
			],
			noFile: [
				'There is no compose file in the source.',
				'It is at the root, named compose.yml or docker-compose.yml'
			],
			badFile: ['The compose file has a mistake.', 'The log says where. Indent with spaces.'],
			archive: ['The archive could not be read.', 'Make it again as .tar.gz, then deploy it'],
			disk: [
				'checkship could not write the files on its disk.',
				'The server that runs checkship has free disk space'
			],
			target: [
				'The target is not ready: its setup failed.',
				'The target’s page says what is wrong, and sets it up again'
			],
			targetBusy: [
				'The target was still being set up.',
				'Wait until it is ready, then deploy again'
			],
			targetLost: [
				'checkship could not reach the target.',
				'The machine is on, and Docker runs there',
				'The target’s page says what is wrong, and sets it up again'
			],
			moved: ['The application moved to another target.', 'Deploy again to use the new one'],
			helper: ['checkship’s helper image could not be pulled.', 'The target reaches the internet'],
			restarted: ['checkship was restarted while it ran.', 'Deploy again'],
			other: ['It stopped before the end.', 'The last lines of the log say why']
		},
		log: {
			title: 'Log',
			label: 'Deployment log',
			loading: 'Loading the log...',
			lost: 'The log could not be loaded. checkship tries again by itself.',
			failed: 'The log could not be loaded.',
			soon: 'Lines appear here as soon as it starts.',
			nothing: 'Nothing was written. It was cancelled before it started.',
			none: 'Nothing was written.',
			search: 'Search this log',
			searchHint: 'Search, -word to hide',
			onlyErrors: (count: number) => (count === 0 ? 'Errors only' : `Errors only, ${count}`),
			lines: (count: number) => (count === 1 ? '1 line' : `${count} lines`),
			linesOf: (count: number, all: number) => `${count} of ${all} lines`,
			levels: {
				step: 'step',
				info: 'info',
				warn: 'warning',
				error: 'error'
			},
			noErrors: 'No errors in this log.',
			noMatch: 'No line matches.',
			showAll: 'Show every line',
			newest: 'Newest lines',
			live: 'Live',
			reconnecting: 'Reconnecting',
			copy: 'Copy the whole log',
			copied: 'Log copied.',
			refused: 'Your browser didn’t allow the copy. Download it instead.',
			download: 'Download',
			wrap: 'Wrap long lines',
			unwrap: 'Don’t wrap long lines',
			compacted:
				'Download and extract lines change in place, one per image layer. Copy gives every line written.'
		},
		way: {
			title: 'Its way',
			archive: 'Uploaded archive',
			gone: 'It no longer exists',
			builds: 'Builds and starts it',
			building: 'Building and starting',
			open: 'Open to visitors',
			still: (number: number) => `Still #${number}`
		},
		services: 'Services',
		addresses: 'The first one is what Visit opens. The default address always works.'
	},
	newDeployment: {
		description: 'It starts after what is already in the queue for this environment.',
		where: 'Where',
		runsOn: (target: string, address: string) => `Runs on **${target}**, ${address}.`,
		replaces: (number: number) => `Replaces #${number}.`,
		first: 'The first one here.',
		what: 'What',
		source: 'Source',
		kinds: {
			git: ['Git', 'A branch or a commit'],
			compose: ['Compose file', 'Paste it or drop it'],
			archive: ['Archive', 'Your folder as .tar.gz']
		},
		branch: 'Branch',
		from: (repository: string) => `From ${repository}`,
		commit: 'Commit',
		commitPlaceholder: 'Latest on the branch',
		commitHint: 'A full or short SHA.',
		aCompose: 'a compose.yml',
		orWrite: 'Or write it below.',
		found: (services: string) => `Services: ${services}.`,
		opens: 'A service that opens a port gets an address.',
		anArchive: 'a .tar.gz archive',
		archiveHint: 'With the compose file at its root.',
		script: 'Do the same from a script',
		command: 'The command',
		copyCommand: 'Copy the command',
		key: 'Put your key from Settings, API key, in CHECKSHIP_KEY. In a pipeline, keep it as a secret of your CI, never in the code.',
		problems: {
			noBranch: 'Enter a branch.',
			badCommit: 'Digits and letters from a to f, at least 4 of them.',
			noArchive: 'Choose an archive.',
			notArchive: 'It has to be a .tar.gz file.',
			tooLarge: 'The server doesn’t take an archive this large.',
			badEntry: 'It holds something other than files and folders, or a path that leaves it.'
		}
	},

	composePage: {
		what: (environment: string) => `What ${environment} runs. Change it here and deploy.`,
		file: 'Compose file',
		/** Where the text comes from. */
		from: {
			title: 'Where it comes from',
			runs: (environment: string) => `${environment} runs this file, from`,
			failed: 'This file did not work. It is from',
			pending: 'This file is on its way, with',
			git: (environment: string, branch: string) =>
				`${environment} deploys from Git, branch **${branch}**. Its compose file is in the repository. Edit it there and deploy again, or write one here to deploy it as a compose file instead.`,
			archive: (environment: string) =>
				`${environment} deploys from an archive. Its compose file is inside. Upload a new archive, or write one here to deploy it as a compose file instead.`,
			other: (environment: string, other: string) =>
				`Nothing on ${environment} yet. This starts from the file of ${other}.`,
			nothing: (environment: string) =>
				`Nothing on ${environment} yet. Write its compose file here to deploy it.`
		},
		template: (name: string) =>
			`It runs the ${name} template. Its variables win over what is written here.`,
		variables: 'Open the variables',
		services: 'Services',
		noServices: 'Write a compose file to see its services.',
		submit: (environment: string) => `Save and deploy to ${environment}`,
		changed: 'Changed',
		reset: 'Reset',
		hint: 'Deploying replaces what runs now. The previous deployment stays in Deployments.',
		copy: 'Copy',
		copied: 'Compose file copied.',
		refused: 'Your browser didn’t allow the copy. Download it instead.',
		download: 'Download'
	},

	logs: {
		services: 'All services',
		service: 'Service',
		search: 'Search the lines',
		searchHint: 'Search, -word to hide',
		onlyErrors: 'Errors only',
		tail: 'Lines to load',
		last: (count: number) => `Last ${count} lines`,
		containers: 'Containers',
		/** How a container is. */
		states: {
			running: 'Running',
			healthy: 'Running, healthy',
			unhealthy: 'Running, unhealthy',
			starting: 'Running, health check starting',
			restarting: 'Restarting',
			exited: 'Exited',
			paused: 'Paused in Docker',
			created: 'Created, not started',
			removing: 'Removing',
			dead: 'Dead, Docker could not remove it'
		},
		exitedWith: (code: number) => `Exited with code ${code}`,
		outOfMemory: 'out of memory',
		restarts: (count: number) => (count === 1 ? '1 restart' : `${count} restarts`),
		started: 'started',
		connecting: 'Connecting',
		connectingLong: 'Connecting to the containers...',
		reconnecting: 'Reconnecting',
		live: 'Live',
		paused: 'Paused',
		stopped: 'Stopped',
		count: (shown: number, all: number) => `${shown} of ${all} lines`,
		pause: 'Pause',
		follow: 'Follow',
		held: (count: number) => (count === 1 ? '1 new line' : `${count} new lines`),
		menu: 'the logs',
		copyAll: 'Copy all',
		copyAllNote: (count: number) =>
			count === 1 ? 'The line shown' : `The ${count} lines shown, one per line`,
		copyOne: 'Copy as one line',
		copyOneNote: 'The lines shown, joined with |',
		copied: (count: number) => (count === 1 ? '1 line copied.' : `${count} lines copied.`),
		download: 'Download',
		times: 'Show times',
		wrap: 'Wrap long lines',
		clear: 'Clear the view',
		clearNote: 'Only here. Docker keeps the lines.',
		copyLine: 'Copy this line',
		lineCopied: 'Line copied',
		list: 'Log lines. Arrow keys move, Enter copies a line.',
		cutLine: 'Line cut at 64 KiB',
		dropped: 'Older lines were dropped. checkship keeps the newest 5,000 here.',
		noMatch: 'No line matches. Change the search or the filters to see more.',
		showAll: 'Show every line',
		none: 'No lines yet. New ones appear here as they are written.',
		allStopped:
			'**Every container has stopped.** These are their last lines. The page picks up the next start by itself.',
		lost: 'The connection was lost. The lines go on from the last one when it is back.',
		fallback: 'Your browser didn’t allow the copy. Press Ctrl C.',
		done: 'Done',
		source: 'Read from Docker while this page is open. checkship keeps no copy.',
		keys: 'Arrow keys move between lines, Enter copies one.',
		tooMany: 'Too many logs are open',
		tooManyReason: 'You can follow 3 at once. Close this page in another window, then try again.',
		closed: 'Docker can’t read these logs',
		closedReason:
			'The containers use a logging driver that keeps no copy on the server. Use json-file, local or journald.',
		drivers: 'About logging drivers',
		failed: 'The logs stopped',
		failedReason: 'Something went wrong while reading them. The application keeps running.',
		nothing: 'Nothing is running here yet',
		nothingReason: (environment: string) =>
			`Deploy to ${environment} to see what its containers write.`
	}
};
