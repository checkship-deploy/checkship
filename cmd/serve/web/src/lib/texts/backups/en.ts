const many = (count: number, one: string, more: string) => `${count} ${count === 1 ? one : more}`;
const count = (value: number) => many(value, 'backup', 'backups');
const copies = (value: number) => many(value, 'copy', 'copies');

export const backups = {
	title: 'Backups',
	tabs: { overview: 'Overview', all: 'All backups', storage: 'Storage' },
	/** Beside the tab of the storage. */
	storageDown: 'not reachable',
	storageMissing: 'not set up',
	create: 'New backup',
	upload: 'Upload',
	count,
	copies,
	volumes: (value: number) => many(value, 'volume', 'volumes'),
	environments: (value: number) => many(value, 'environment', 'environments'),
	inEnvironment: { production: 'production', staging: 'staging' },
	loading: 'Loading the backups...',
	failed: 'The backups didn’t load',
	failedReason: 'checkship didn’t answer. Your backups are safe where they are.',
	deleted: '(deleted)',

	/** What started it. */
	triggers: {
		manual: 'By hand',
		upload: 'Uploaded',
		before_restore: 'Before a restore',
		before_delete: 'Before a deletion',
		before_target_change: 'Before a move'
	},
	triggerNotes: {
		manual: 'Someone asked for it.',
		upload: 'A file from your computer.',
		before_restore: 'So a restore can be undone.',
		before_delete: 'Kept when an application is deleted.',
		before_target_change: 'Before it moved to another target.'
	},
	phases: {
		waiting: 'Waiting',
		copying: 'Copying',
		sending: 'Sending to storage',
		cancelled: 'Cancelled',
		failed: 'Failed',
		onlyHere: 'Only on this server',
		both: 'In two places',
		bothHere: 'Twice on this server',
		stored: 'In storage',
		local: 'On this server'
	},
	restoreStates: {
		pending: 'Waiting',
		running: 'Restoring',
		succeeded: 'Restored',
		failed: 'Failed',
		cancelled: 'Cancelled'
	},
	/** What the server says, by its code: what happened, and what to do. */
	errors: {
		target_connect_failed: [
			'The target didn’t answer',
			'Check that it is on, that Docker runs there and that checkship can sign in to it, then try again.'
		],
		volume_copy_failed: [
			'A volume could not be copied',
			'Check its target: Docker there refused to read or write the volume. Then try again.'
		],
		server_disk_full: [
			'This server has no room left',
			'Delete backups or files on the server of checkship, then try again.'
		],
		target_disk_full: [
			'The target has no room left',
			'Free some room on the disk of the target, then try again.'
		],
		volume_shared: [
			'Another application uses one of these volumes',
			'Replacing it would change that application too. Give each its own volume, or leave this one out.'
		],
		volumes_half_replaced: [
			'An earlier restore left the volumes half replaced',
			'Restore all of them, or restore the safety backup of that earlier restore.'
		],
		volume_not_found: [
			'One of these volumes is not there any more',
			'Deploy the application so its volumes exist, or choose others.'
		],
		no_volumes: [
			'This environment has no volume with a name',
			'Name a volume in the compose file to have it in backups.'
		],
		helper_image_pull_failed: [
			'The target could not download the image that copies volumes',
			'Check its internet access, or set another image with the server’s variables.'
		],
		checksum_mismatch: [
			'The file is not the one that was saved',
			'It changed or was damaged since. Use another backup.'
		],
		archive_damaged: ['The file is damaged', 'Use another copy of it, or another backup.'],
		archive_unpacked_too_large: [
			'Unpacked it is too large',
			'A larger limit for uploads (BACKUPS_MAX_UPLOAD_SIZE) also allows more here.'
		],
		unsafe_archive_entry: [
			'It holds a link or a device that reaches outside its volume',
			'checkship never makes such a file. Don’t trust it.'
		],
		storage_not_ready: ['The storage is still being set up', 'Try again in a moment.'],
		storage_unreachable: [
			'The storage didn’t answer',
			'Check that it is on, and its address and port.'
		],
		storage_certificate_invalid: [
			'The certificate of the storage is not valid',
			'Fix the certificate. Without HTTPS the keys and your data would travel in clear.'
		],
		storage_credentials_refused: [
			'The storage refused the access key or its secret',
			'Copy both again from your provider.'
		],
		storage_bucket_refused: [
			'This key can’t use that bucket',
			'Give the key the right to list, read, write and delete in it.'
		],
		storage_read_write_failed: [
			'The storage didn’t give back what was written',
			'Give the key the right to read, write and delete in the bucket.'
		],
		storage_copy_incomplete: [
			'The storage kept only a part of the file',
			'Check that it has room left, then send it again.'
		],
		backup_store_failed: [
			'The storage didn’t take the file',
			'Check its bucket, its room and the rights of its key.'
		],
		backup_not_finished: ['This backup is still being made', 'Wait until it is done.'],
		backup_not_restorable: ['This backup failed', 'There is nothing in it to restore.'],
		backup_not_retryable: ['It is already on its way', 'Only a failed backup can be tried again.'],
		backup_already_started: ['It has already started', 'It can’t be cancelled any more.'],
		job_already_started: ['It has already started', 'It can’t be cancelled any more.'],
		backup_in_use: ['A restore uses this backup', 'Wait until that restore is done.'],
		server_reset: ['checkship restarted while it ran', 'Try again.'],
		app_cleanup_requested: ['This application is being deleted', 'Choose another one.'],
		target_cleanup_requested: ['Its target is being deleted', 'Choose another one.'],
		cancelled: ['It was cancelled', 'Nothing was copied.']
	} as Record<string, [what: string, todo: string]>,
	otherError: ['It stopped with an error', 'The logs of checkship say more.'] as [string, string],

	// The first page
	reach: {
		title: 'How far back you can go',
		of: (recent: number, all: number) => `${recent} of ${all}`,
		recent: (value: number): string =>
			value === 1 ? 'has a backup from the last 7 days' : 'have a backup from the last 7 days',
		ages: { day: 'within a day', week: 'within a week', old: 'older', never: 'never' },
		scale: ['30 days', '14', '7 days', '1 day', 'Now'],
		never: 'Never backed up',
		nothing: 'Nothing to go back to',
		first: 'The first one',
		before: (age: string) => `Before: ${age}`,
		lastFailed: 'The last try failed',
		backUp: 'Back up',
		backUpOf: (app: string, environment: string) => `Back up ${app}, ${environment}`,
		all: (value: number) => `Show all ${value}`,
		legend: 'Each dot is a backup. The bar is what you would lose if you had to go back now.',
		point: (app: string, date: string, more: string) => `${app}, ${date}, ${more}`,
		pointFailed: 'failed',
		reading: 'Reading the volumes of your applications...',
		unread: (value: number) =>
			value === 1
				? '1 environment is missing here: its target didn’t answer.'
				: `${value} environments are missing here: their target didn’t answer.`,
		none: 'None of your applications keeps data in a volume.',
		notLoaded: 'The applications didn’t load. The rest of the page is up to date.'
	},
	quick: {
		question: (app: string, environment: string, took: string) =>
			`Backs up every volume of **${app}** in ${environment}. Its containers stop while they are copied${took && `, about ${took}`}.`,
		confirm: 'Back up now',
		sending: 'Sending...',
		choose: 'Choose volumes, or keep it running'
	},
	attention: {
		title: 'Needs attention',
		storage: '**The storage can’t be reached**',
		storageNote: 'New backups stay on this server only until it answers.',
		seeWhy: 'See why',
		lastFailed: (app: string, environment: string) =>
			`The last backup of **${app}** in ${environment} failed`,
		notRunning: (services: string, app: string) =>
			`**${services}** of ${app} didn’t start again after its backup`,
		notRunningNote: 'Its logs say why. Deploy it again to start it.',
		openApp: 'Open application',
		details: 'Details',
		onlyHere: (value: number) =>
			`**${count(value)}** ${value === 1 ? 'is' : 'are'} only on this server`,
		onlyHereNote: 'Sending to storage failed.',
		former: (value: number) => `**${copies(value)}** can’t be moved from the storage used before`
	},
	now: {
		title: 'Now',
		quiet: 'Nothing runs. This was the latest.',
		copying: (waiting: number) => (waiting > 0 ? `Copying, ${waiting} waiting` : 'Copying now'),
		waits: 'It waits for its turn.',
		about: (duration: string) => `of about ${duration}`,
		longer: (duration: string) => `usually ${duration}`,
		steps: 'Steps',
		allVolumes: 'All volumes',
		stopped: 'Containers stopped',
		running: 'Containers running',
		copied: 'Copied here',
		stored: 'In storage'
	},
	where: {
		title: 'Where the copies are',
		here: 'This server',
		holds: (value: number, size: string) => `${copies(value)}, ${size}`,
		none: 'No storage yet',
		noneNote: 'Every copy is on this server',
		on: (target: string) => `Storage on ${target}`,
		settingUp: 'Being set up',
		down: 'Not reachable',
		same: 'All on one machine',
		sameNote: 'The storage runs on this server too',
		single: (value: number) => `${value} in one place only`,
		singleNote: 'Losing that place loses them.',
		both: 'All in two places',
		bothNote: 'One place can fail without a loss.'
	},
	period: {
		backups: (value: number): string => (value === 1 ? 'backup' : 'backups'),
		worked: 'worked',
		usual: 'usual time',
		room: 'used by all copies',
		none: 'None',
		grew: (size: string, days: number) => `${size} more than ${days} days ago`,
		same: 'Did not grow',
		days: 'Day by day',
		runs: 'Backups',
		space: 'Space used',
		succeeded: 'Worked',
		failed: 'Failed',
		stored: 'In storage',
		here: 'On this server',
		noneThatDay: 'no backup',
		failedOnes: (value: number) => `${value} failed`,
		inStorage: (size: string) => `${size} in storage`,
		onServer: (size: string) => `${size} here`
	},
	size: {
		title: 'What takes the space',
		of: (size: string) => `of ${size}`,
		others: (value: number) => many(value, 'other application', 'other applications')
	},
	why: { title: 'What started them', none: 'None in this period.' },
	empty: {
		title: 'Nothing to back up yet',
		reason: 'Backups copy the volumes of your applications. None of them has a volume.',
		apps: 'See applications',
		upload: 'Upload a backup'
	},
	first: {
		title: 'Your first backup',
		reason: (value: number) =>
			value === 1
				? '1 environment keeps data, and there is no copy of it yet.'
				: `${value} environments keep data, and there is no copy of it yet.`,
		storage: 'Choose a second place',
		storageNote:
			'Without one, a copy is lost together with this server. You can also do this later.',
		storageReady: 'The storage is ready',
		storageReadyNote: 'Copies go there too.',
		setUp: 'Set up storage',
		without: 'Back up without it',
		make: 'Back up an application',
		makeNote: (app: string, environment: string) => `${app} in ${environment}, for example.`,
		restore: 'Try to restore it',
		restoreNote: 'Into staging, so production is not touched.',
		docs: 'How backups work'
	},

	// The list
	list: {
		search: 'Search backups',
		searchHint: 'Name, volume or person',
		app: 'Application',
		allApps: 'All applications',
		allEnvironments: 'All environments',
		state: 'State',
		allStates: 'All states',
		states: {
			good: 'Worked',
			single: 'In one place only',
			failed: 'Failed',
			busy: 'Not finished'
		},
		none: 'No backup fits',
		hidden: (value: number) => `${value} ${value === 1 ? 'is' : 'are'} hidden by the filters.`,
		empty: 'No backups yet',
		emptyNote: 'They show here as soon as you make one.',
		clear: 'Clear filters',
		shown: (value: number, all: number) => `${value} of ${all}`,
		more: 'Show older',
		end: 'That is all of them.',
		open: 'Open'
	},

	// One backup
	restore: 'Restore',
	download: 'Download',
	tryAgain: 'Try again',
	starting: 'Starting...',
	send: 'Send to storage',
	sendAgain: 'Send again',
	sending: 'Sending...',
	sent: 'It is on its way to the storage.',
	cancel: 'Cancel backup',
	cancelling: 'Cancelling...',
	cancelled: 'The backup is cancelled.',
	notFound: 'Backup not found',
	notFoundReason: 'It was deleted, or the address is wrong.',
	notLoaded: 'This backup didn’t load',
	remove: {
		ask: 'Delete',
		question: (app: string, date: string) => `Deletes the backup of **${app}** from ${date}`,
		/** After the question. */
		both: ', here and in storage. This can’t be undone.',
		stored: ', in storage. This can’t be undone.',
		here: ', on this server. This can’t be undone.',
		nowhere: '. This can’t be undone.',
		last: (environment: string) => `**It is the only good one of ${environment}.**`,
		confirm: 'Delete backup',
		done: 'The backup is deleted.',
		refused: (reason: string) => `Not deleted. ${reason}. The backup is still there.`
	},
	onlyHere: (reason: string) => `**This copy is only on this server.** ${reason}.`,
	notSent: '**This copy is only on this server.** It was never sent to the storage.',
	former: '**This backup is still in the storage used before.** It moves to the new one by itself.',
	formerFailed: (reason: string) =>
		`**This backup is still in the storage used before.** It could not be moved: ${reason}. checkship tries again.`,
	lost: '**This backup is in a storage that checkship no longer knows.** It can’t be restored until that storage is set up again.',
	seeStorage: 'See storage',
	notRunning: (services: string) =>
		`**${services}** didn’t start again after the copy. Its logs say why.`,
	way: {
		title: 'The way it went',
		now: 'On its way',
		again: 'The containers start again right after.',
		runs: 'The containers run again.',
		file: 'Your file',
		all: 'All volumes',
		toCopy: 'To copy',
		copying: 'Copying',
		notCopied: 'Not copied',
		copied: 'Copied and checked',
		here: 'A copy is here',
		removed: 'Removed after sending',
		sending: 'Sending',
		stored: 'In storage',
		notStored: 'Not in storage',
		notSent: 'It was not sent',
		noStorage: 'None is set up'
	},
	holds: {
		title: 'What it holds',
		willHold: (names: string) => `It will hold ${names}.`,
		everything: 'every volume',
		nothing: 'Nothing. It was cancelled before it started.',
		files: (value: string, isOne: boolean) => `${value} ${isOne ? 'file' : 'files'}`,
		leftOut: 'Left out'
	},
	todo: { title: 'What to do', untouched: 'The application was not changed.' },
	around: {
		title: 'Before and after it',
		newest: 'This is the newest',
		older: 'Older',
		newer: 'Newer',
		gone: 'Its application is deleted, so there will be no newer one. You can restore it into another application.'
	},
	restoredTo: {
		title: 'Restored to',
		safety: 'With a safety backup',
		noSafety: 'Without a safety backup'
	},
	keepsPassword:
		'**It holds the data, not the password.** The database keeps the password it had that day. Restored into another application, that one needs the same password.',
	details: {
		title: 'Details',
		by: 'Asked by',
		at: 'Asked',
		took: 'Took',
		from: 'From',
		containers: 'Containers',
		stopped: 'Stopped during the copy',
		running: 'Left running',
		checksum: 'the checksum',
		code: 'Error code'
	},
	restoring: {
		running: 'Restoring now',
		waiting: 'A restore waits',
		succeeded: 'Restored',
		failed: 'The restore failed',
		leave: 'You can leave this page. It goes on.',
		waits: 'It starts as soon as no deployment of this environment runs.',
		done: 'The application runs again, with the data of this backup.',
		doneBut: (services: string) =>
			`The data of this backup is there, but ${services} didn’t stay up. Its logs say why.`,
		untouched: (reason: string) => `${reason}. Nothing was replaced.`,
		putBack: (reason: string) =>
			`${reason}. What was there was put back, and the application runs as before.`,
		stopped: (reason: string) =>
			`${reason}. What was there could not be put back either. The application stays stopped, so it doesn’t start on half of its data.`,
		steps: 'Steps',
		checking: ['File checked', 'SHA-256'],
		saving: ['Safety backup', 'To go back'],
		stopping: ['Stopped', ''],
		replacing: ['Volumes replaced', ''],
		starting: ['Started again', ''],
		puttingBack: 'Putting back what was there',
		undo: 'Undo it',
		safety: 'Restore the safety backup',
		cancel: 'Cancel restore',
		cancelled: 'The restore is cancelled. Nothing was replaced.'
	},

	// Restoring one
	restorePage: {
		title: 'Restore a backup',
		into: 'Into',
		choose: 'Choose an application',
		deleted: (app: string) => `**${app}** is deleted. Choose the application that gets its data.`,
		same: 'Back to where it came from. What is there now is replaced.',
		other: (app: string, environment: string) => `${app} in ${environment} is not touched.`,
		replaces: 'replaces the one that is there',
		isNew: 'new there',
		snapshot: 'Back up what is there first',
		snapshotNote: 'If the restore fails, checkship puts it back by itself.',
		noSnapshot: 'Without it, there is no way back.',
		password: (date: string, app: string) =>
			`The database keeps the password it had on ${date}. If ${app} has another one, change it there after the restore.`,
		submit: (volumes: string) => `Restore ${volumes}`,
		question: (volumes: string, app: string, environment: string) =>
			`Replaces **${volumes}** of **${app}** in ${environment}.`,
		savedFirst: 'What is there now is backed up first.',
		lost: 'What is there now is lost.',
		confirm: 'Restore now',
		sending: 'Sending...',
		started: 'The restore has started.',
		plan: 'What happens',
		steps: {
			check: ['Checks the file', 'That it is complete and unchanged'],
			save: ['Backs up what is there', 'So you can go back'],
			stop: ['Stops the application', ''],
			replace: ['Replaces the volumes', 'None chosen'],
			start: ['Starts it again', '']
		},
		waits: 'Deployments of this environment wait until it is done.'
	},
	// Making one
	make: {
		title: 'New backup',
		what: 'A copy of the volumes of one environment.',
		choose: 'What to back up',
		last: (age: string, size: string) => `Last backup ${age}, ${size}.`,
		never: 'Never backed up before.',
		usedBy: (services: string) => `Used by ${services}`,
		notUsed: 'No service uses it now',
		reading: 'Reading the volumes...',
		unreachable: (target: string) => `${target} didn’t answer, so its volumes can’t be shown.`,
		nothing: (environment: string) => `Nothing in ${environment} keeps data in a volume.`,
		stop: 'Stop its containers while copying',
		stopped: 'So every file fits together.',
		stoppedFor: (took: string) => `So every file fits together. They are down for about ${took}.`,
		notStopped: 'Files that change during the copy may not fit together.',
		notStoppedDatabase: 'A database that writes during the copy may not start from it.',
		submit: (volumes: string) => `Back up ${volumes}`,
		sending: 'Sending...',
		where: 'Where it goes',
		on: (target: string) => `On ${target}`,
		here: 'This server',
		hereNote: 'Checked, with its SHA-256',
		noStorage: 'No storage yet',
		noStorageNote: 'The copy stays on this server only',
		second: 'A second copy',
		change: 'Change the storage',
		leftOut: 'Left out: folders of the target, and the passwords and variables of the application.'
	},
	notIn: (path: string, service: string) => `**Not in backups:** ${path} of ${service}.`,
	skipped: {
		bind: 'It is a folder of the server, not a volume. Name a volume in the compose file to include it.',
		anonymous: 'Its volume has no name. Give it one in the compose file to include it.',
		external: 'It is an external volume, made outside of checkship.'
	},
	// Adding a file
	uploadPage: {
		title: 'Upload a backup',
		what: 'A file you downloaded from checkship before, here or on another server.',
		file: 'a backup file',
		hint: (size: string) => `.tar.gz, at most ${size}`,
		belongs: 'Belongs to',
		choose: 'Choose an application',
		asWritten: 'As written in the file',
		submit: 'Upload',
		sending: 'Uploading...',
		progress: 'Upload',
		sent: (part: string, all: string) => `${part} of ${all}`,
		checking: 'Checking the file...',
		stop: 'Stop',
		added: 'The backup is added.',
		noFile: 'Choose the file of a backup.',
		noApp: 'Choose the application it belongs to.',
		notBackup: 'This is not a backup. Choose the .tar.gz file that checkship made.',
		tooLarge: 'Too large for this server (BACKUPS_MAX_UPLOAD_SIZE).',
		plan: 'What happens',
		steps: [
			['The file is sent', 'You see how far it is'],
			['It is checked', 'Its links, and its size unpacked'],
			['It joins the list', 'Nothing is restored yet']
		] as [string, string][]
	},

	// The storage
	storage: {
		failed: 'The storage settings didn’t load',
		working: 'Working',
		settingUp: 'Being set up',
		down: 'Not reachable',
		noSecond: 'No second copy',
		moving: (value: number) => `Moving ${copies(value)}`,
		problem: '**checkship can’t reach the storage.**',
		problemNote:
			'New backups stay on this server, and are sent when it works again. checkship keeps trying.',
		setUpFailed: '**The storage could not be set up.**',
		changeIt: 'Change it',
		tryNow: 'Try now',
		volumes: 'Your volumes',
		here: 'This server',
		second: 'A second place',
		notChosen: 'Not chosen yet',
		soon: 'Ready in a moment',
		settings: 'Settings',
		where: 'Where backups go',
		setUp: 'Set up',
		onlyHere: 'This server only',
		own: (target: string) => `checkship’s own storage, on ${target}`,
		keep: 'Keep a copy on this server',
		keeps: 'Yes. Restores are faster, and a second place is there.',
		keepsHere: 'Yes. Restores are faster.',
		keepsNot: 'No. It is removed once the storage has it.',
		keepOn: 'Every backup is then in two places.',
		keepOff: (value: number) =>
			`New backups are removed here once the storage has them. The ${value} that are here stay.`,
		saved: 'Saved.',
		savedMoving: 'Saved. The copies move to the new place one by one.',
		formerTitle: 'Still in the storage used before',
		formerBucket: 'An S3 storage',
		formerLeft: (value: number) => `${copies(value)} left`,
		formerOnTheWay: 'On their way to the new place',
		formerNote:
			'Each copy is removed there once it has arrived in the new place. Keep that storage running until then.',
		modes: {
			external: ['S3 storage', 'Safest: away from your servers'],
			builtin: ['One of your targets', 'checkship runs the storage there'],
			local: ['This server only', 'No second copy']
		},
		target: 'Target',
		noTargets: 'No target is ready.',
		sameServer:
			'**This target is this server.** If it is lost, your applications and every copy are lost together.',
		sameMachine:
			'**This storage runs on this server.** If it is lost, your applications and every copy are lost together.',
		sameTarget: (value: number, target: string) =>
			`**${many(value, 'application keeps', 'applications keep')} data on ${target} too.** If that machine is lost, the data and its copies are lost together.`,
		apart: 'No application runs there, so one loss doesn’t take both.',
		provider: 'Provider',
		otherProvider: 'Another one',
		endpoint: 'Endpoint',
		endpointHint: 'Without https://',
		bucket: 'Bucket',
		bucketHint: 'Created if it doesn’t exist',
		region: 'Region',
		accessKey: 'Access key',
		secretKey: 'Secret key',
		secretSaved: 'Saved. Leave empty to keep it',
		prefix: 'Folder in the bucket',
		https: 'Use HTTPS',
		noHttps: 'Keys and backups travel in clear.',
		pathStyle: 'Bucket name in the path',
		pathStyleHint: 'Most providers other than AWS need this.',
		needed: 'Fill this in.',
		noProtocol: 'Only the host and its port, without https://.',
		test: 'Test it',
		testing: 'Testing...',
		tests: {
			title: 'Test',
			answers: 'It answers',
			signsIn: 'Signs in',
			bucket: 'Opens the bucket',
			files: 'Writes, reads, deletes'
		},
		works: 'It works. A small file was written, read and deleted.',
		moveHere: (value: number, place: string) =>
			`${many(value, 'copy in', 'copies in')} ${place} ${value === 1 ? 'is' : 'are'} brought back to this server. From then on there is no second copy.`,
		moveThere: (value: number, place: string) =>
			`${many(value, 'copy in', 'copies in')} ${place} ${value === 1 ? 'moves' : 'move'} to the new place. Each is removed there once it has arrived.`,
		oldPlace: 'the storage used now',
		lost: {
			title: 'If something is lost',
			app: 'An application breaks',
			appNote: (value: number) =>
				value > 0 ? `Restore it from any of ${count(value)}.` : 'There is no backup yet.',
			server: 'This server is lost',
			serverDown: 'What is in the storage survives, but it can’t be reached now.',
			serverSame:
				'The storage runs on it too, so every backup is lost with it. Choose another target or an S3 storage elsewhere.',
			serverSurvive: (value: number, place: string, missing: number) =>
				`${copies(value)} in ${place} ${value === 1 ? 'survives' : 'survive'}.${missing > 0 ? ` ${missing} would be lost.` : ''}`,
			serverAll: 'Every backup is lost with it.',
			target: (name: string) => `${name} is lost`,
			targetKept: (value: number) =>
				`${many(value, 'application runs', 'applications run')} there too. Only the copies on this server remain.`,
			targetGone: (value: number) =>
				`${many(value, 'application runs', 'applications run')} there too. Data and copies go together.`,
			storage: 'The storage is lost',
			storageKept: (value: number) =>
				`${copies(value)} on this server ${value === 1 ? 'remains' : 'remain'}.`,
			storageGone: 'No copy is kept on this server.',
			install: 'checkship is installed again',
			installNote:
				'Upload the files again. Passwords and variables are not in them, so keep those yourself.'
		},
		images: 'Images checkship uses for this',
		helperImage: 'To copy volumes',
		storageImage: 'For its own storage',
		imagesNote: 'Other ones are set with the server’s variables.'
	}
};

export type BackupTexts = typeof backups;
