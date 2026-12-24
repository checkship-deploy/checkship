import type { Texts } from '../en';

export const apps: Texts['apps'] = {
	title: 'Applications',
	all: 'Toutes les applications',
	add: 'Nouvelle application',
	addMenu: {
		template: 'Depuis un modèle',
		templateNote: 'Prêt à l’emploi, comme PostgreSQL ou Gitea',
		own: 'La vôtre',
		ownNote: 'Depuis Git, un fichier compose ou une archive'
	},
	counts: {
		failed: (count: number) => `${count} en échec`,
		queued: (count: number) => `${count} dans la file`
	},
	loading: 'Chargement des applications...',
	failed: "Les applications n'ont pas pu se charger",
	failedReason: "checkship n'a pas répondu. Vos applications continuent de tourner.",
	empty: 'Créez votre première application',
	emptyReason:
		'Ce que vous voulez faire tourner sur votre serveur : votre code, ou un modèle prêt à l’emploi.',
	quickstart: 'Lire le guide',
	search: 'Rechercher une application',
	searchHint: 'Rechercher',
	target: 'Cible',
	allTargets: 'Toutes les cibles',
	noMatch: 'Aucune application ne correspond.',
	clear: 'Effacer les filtres',
	columns: {
		name: 'Application',
		last: '12 derniers',
		actions: 'Actions'
	},
	row: {
		deleting: 'Suppression en cours',
		noPage: 'Pas de page web',
		noAddress: 'Pas encore d’adresse',
		nothing: 'Rien encore',
		isLive: (number: number) => `#${number} en ligne`,
		stillLive: (number: number) => `#${number} reste en ligne`,
		is: {
			succeeded: (number: number) => `#${number} en ligne`,
			failed: (number: number) => `#${number} en échec`,
			running: (number: number) => `#${number} se déploie`,
			waiting: (number: number) => `#${number} attend`,
			cancelled: (number: number) => `#${number} annulé`
		}
	},
	/** The state of a deployment in one word. */
	states: {
		succeeded: 'Réussi',
		failed: 'En échec',
		running: 'En cours',
		waiting: 'En attente',
		cancelled: 'Annulé'
	},
	menu: {
		deploy: 'Nouveau déploiement',
		logs: 'Journaux',
		settings: 'Réglages',
		access: 'Connexion et accès',
		copyAddress: 'Copier l’adresse',
		copied: 'Adresse copiée.',
		refused: (address: string) => `Votre navigateur a refusé la copie. L’adresse est ${address}.`
	},
	remove: {
		question: (name: string) =>
			`Supprime tous les conteneurs, réseaux et volumes de **${name}**, en production et en staging, avec ses déploiements et journaux. C’est définitif.`,
		confirm: 'Supprimer l’application',
		backup: 'Sauvegarder d’abord les volumes',
		withBackup:
			'Les sauvegardes restent dans Sauvegardes après la suppression. Si l’une échoue, rien n’est supprimé.',
		withoutBackup: 'Les volumes sont supprimés sans copie.',
		done: (name: string) => `${name} est supprimée.`,
		busy: 'Un déploiement tourne encore. Attendez sa fin, ou annulez-le.'
	},
	/** Beside the button of a form when nothing was saved. */
	notSaved: {
		offline:
			'**Pas enregistré.** checkship n’a pas répondu. Votre saisie est toujours là : vous pouvez réessayer.',
		failed:
			'**Pas enregistré.** Une erreur est survenue sur le serveur. Ses journaux ont les détails.',
		refused: (code: string) => `**Pas enregistré.** Le serveur a refusé : \`${code}\`.`
	},

	backups: {
		title: 'Sauvegardes',
		upload: 'Importer',
		all: 'Toutes les sauvegardes',
		loading: 'Chargement des sauvegardes...',
		inUse: (count: number) => `${count} en service`,
		none: 'Pas encore de sauvegarde.',
		more: 'Afficher plus',
		shown: (shown: number, all: number) => `${shown} sur ${all}`,
		volumes: (count: number) => (count > 1 ? `${count} volumes` : `${count} volume`),
		files: (count: string, isOne: boolean) => `${count} ${isOne ? 'fichier' : 'fichiers'}`,
		/** What started it. */
		triggers: {
			manual: 'Faite à la main',
			upload: 'Importée',
			before_restore: 'Avant une restauration',
			before_delete: 'Avant une suppression',
			before_target_change: 'Avant un changement de cible'
		},
		states: {
			saved: 'Enregistrée',
			onlyHere: 'Seulement sur ce serveur',
			onlyStored: 'Seulement sur le stockage',
			waiting: 'En attente',
			copying: 'Copie en cours',
			failed: 'En échec'
		},
		failed: 'Les sauvegardes n’ont pas pu se charger',
		failedReason: 'checkship n’a pas répondu. Vos sauvegardes sont toujours là.',
		noVolumes: 'Aucun volume à sauvegarder',
		noVolumesReason:
			'Cette application ne garde rien sur le disque. Nommez un volume dans son fichier compose et il s’affichera ici.',
		openCompose: 'Ouvrir le fichier compose',
		what: 'Ce que cette application garde sur le disque. Une sauvegarde le copie dans un seul fichier.',
		backUp: 'Sauvegarder',
		numbers: {
			last: 'la dernière réussie',
			backups: (count: number): string => (count > 1 ? 'sauvegardes' : 'sauvegarde'),
			failed: (count: number) => `${count} en échec`,
			worked: 'réussies',
			stored: 'sur le stockage',
			local: 'sur ce serveur',
			onlyLocal: (size: string) => `${size} seulement sur ce serveur`
		},
		onDisk: 'Sur le disque',
		reading: 'Lecture des volumes...',
		unreachable: (target: string) =>
			`${target} n’a pas répondu : ses volumes ne peuvent pas être affichés. Vos sauvegardes sont en sécurité.`,
		nothingHere: (environment: string) =>
			`Rien en ${environment} ne garde de données dans un volume.`,
		usedBy: (services: string) => `utilisé par ${services}`,
		backedUp: 'Sauvegardé',
		never: 'Jamais sauvegardé',
		lastBackup: 'dernière sauvegarde',
		neverBefore: 'jamais sauvegardé',
		/** What a backup doesn't hold. */
		notIn: (path: string, service: string) => `**Pas sauvegardé :** ${path} de ${service}.`,
		skipped: {
			bind: 'C’est un dossier du serveur, pas un volume. Nommez un volume dans le fichier compose pour l’inclure.',
			anonymous:
				'Son volume n’a pas de nom. Donnez-lui-en un dans le fichier compose pour l’inclure.',
			external: 'C’est un volume externe, créé hors de checkship.'
		},
		chart: {
			title: '30 derniers jours',
			show: 'Ce qui s’affiche',
			byDay: 'Sauvegardes de chaque jour',
			saved: 'Enregistrées',
			failed: 'En échec',
			savedOnes: (count: number) => (count > 1 ? `${count} enregistrées` : `${count} enregistrée`),
			noneThatDay: 'aucune sauvegarde',
			room: 'Place prise',
			roomByDay: 'Place prise chaque jour',
			keptInAll: 'Conservé en tout'
		},
		weeks: {
			title: 'Les 13 dernières semaines',
			label: (days: number) => `${days} des 91 derniers jours ont une sauvegarde`,
			saved: 'Enregistrée',
			oneFailed: 'Une en échec',
			why: 'Ce qui les a lancées'
		},
		// One backup
		notFound: 'Sauvegarde introuvable',
		notFoundReason: 'Elle a été supprimée.',
		notLoaded: 'Cette sauvegarde n’a pas pu se charger',
		restore: 'Restaurer',
		download: 'Télécharger',
		tryAgain: 'Réessayer',
		trying: 'Démarrage...',
		remove: {
			ask: 'Supprimer',
			question: 'Supprime le fichier ici et sur le stockage. C’est définitif.',
			confirm: 'Supprimer la sauvegarde',
			done: 'La sauvegarde est supprimée.'
		},
		wrong: 'Ce qui n’a pas marché',
		onlyHere: (reason: string) => `Elle est seulement sur ce serveur. ${reason}`,
		sendAgain: 'Renvoyer',
		sending: 'Envoi...',
		sent: 'Elle part vers le stockage.',
		way: {
			title: 'Son chemin',
			copied: 'Copiée',
			meanwhile: 'Les conteneurs attendent',
			whileRunning: 'Pendant que l’application tourne',
			stopped: 'Arrêtée ici',
			notYet: 'Pas encore commencé',
			stored: 'Sur le stockage',
			notStored: 'Pas sur le stockage',
			second: 'Une deuxième copie',
			kept: 'Gardée sur ce serveur',
			keptNote: 'Aucun stockage n’est configuré',
			removed: 'Sa copie sur ce serveur a été retirée après l’envoi, comme réglé pour le stockage.'
		},
		holds: 'Ce qu’elle contient',
		leftOut: 'Laissé de côté',
		restoredTo: 'Restaurée vers',
		neverRestored: 'Jamais restaurée.',
		restoreStates: {
			pending: 'En attente',
			running: 'Restauration',
			succeeded: 'Restaurée',
			failed: 'En échec'
		},
		deletedApp: 'supprimée',
		details: {
			title: 'Détails techniques',
			by: 'Par',
			from: 'Depuis',
			requested: 'Demandée',
			finished: 'Copiée',
			kept: 'Conservée',
			both: 'Sur ce serveur et sur le stockage',
			local: 'Sur ce serveur',
			stored: 'Sur le stockage',
			checksum: 'l’empreinte',
			code: 'Code d’erreur'
		},
		/** What the server says, by its code. Other codes are shown as they are. */
		errors: {
			storage_not_ready: 'Le stockage n’est pas encore prêt. Réessayez dans un instant.',
			storage_unreachable:
				'Le stockage est injoignable. Vérifiez son adresse, ses clés et son bucket.',
			backup_store_failed:
				'Le stockage n’a pas accepté le fichier. Vérifiez son bucket et les droits de ses clés.',
			backup_not_finished:
				'Cette sauvegarde est encore en cours de copie. Attendez qu’elle soit enregistrée.',
			backup_not_restorable: 'Cette sauvegarde a échoué : il n’y a rien à restaurer.',
			backup_not_retryable: 'Seule une sauvegarde en échec peut être réessayée.',
			volume_not_found: 'Un de ces volumes n’existe plus.',
			no_volumes: 'Cet environnement n’a pas de volume nommé.',
			checksum_mismatch: 'Le fichier a changé depuis son enregistrement. Rien n’a été remplacé.',
			volume_copy_failed:
				'Un volume n’a pas pu être copié. Vérifiez que le disque de sa cible a de la place.',
			helper_image_pull_failed:
				'La cible n’a pas pu télécharger la petite image qui copie les volumes. Vérifiez son accès à Internet.',
			target_connect_failed:
				'La cible n’a pas répondu. Vérifiez qu’elle est allumée et que Docker tourne.',
			server_reset: 'checkship a redémarré entre-temps. Réessayez.',
			app_cleanup_requested: 'Cette application est en cours de suppression.',
			target_cleanup_requested: 'Sa cible est en cours de suppression.'
		} as Record<string, string>,
		otherError: (code: string) => `Le serveur a répondu ${code}.`,
		// Making one
		make: {
			what: 'Copie les volumes cochés dans un seul fichier.',
			nothing: (environment: string) => `Rien à sauvegarder en ${environment}.`,
			stop: 'Arrêter les conteneurs pendant la copie',
			stopped:
				'La manière sûre pour les bases de données. L’application est absente jusqu’à la fin de la copie.',
			notStopped:
				'L’application reste en service, mais un fichier modifié pendant la copie peut être enregistré à moitié, ce qui peut abîmer une base de données.',
			submit: (volumes: string) => `Sauvegarder ${volumes}`,
			where: 'Où elle va',
			thisServer: 'Ce serveur',
			builtin: (target: string) => `Le stockage de checkship sur ${target}`,
			external: 'Votre stockage',
			bucket: (name: string) => `Votre stockage, bucket ${name}`,
			change: 'Changer le stockage'
		},
		uploadPage: {
			title: 'Importer une sauvegarde',
			what: 'Un fichier créé par checkship, ici ou sur un autre serveur.',
			file: 'une sauvegarde checkship',
			asWritten: 'Comme écrit dans le fichier',
			submit: 'Importer la sauvegarde',
			sending: 'Envoi...',
			added: 'Ajoutée.',
			noFile: 'Choisissez le fichier d’une sauvegarde.',
			notBackup:
				'Ce n’est pas une sauvegarde checkship. Choisissez un fichier .tar.gz créé par checkship.',
			tooLarge: 'Ce fichier est plus gros que ce que le serveur accepte (BACKUPS_MAX_UPLOAD_SIZE).'
		},
		restorePage: {
			from: (date: string, size: string) => `La sauvegarde du ${date}, ${size}.`,
			into: 'Vers',
			same: 'L’endroit d’où elle vient.',
			other: 'Un autre endroit. Les volumes sont reconnus par leur nom dans le fichier compose.',
			replaces: 'remplace l’existant',
			isNew: 'nouveau ici',
			snapshot: 'Sauvegarder d’abord les données actuelles',
			noSnapshot: 'Sans elle, aucun retour possible.',
			plan: 'Ce qui va se passer',
			steps: {
				check: 'Vérifier le fichier',
				checksum: 'Son empreinte',
				snapshot: 'Sauvegarder l’existant',
				goBack: 'Pour pouvoir revenir',
				stop: 'Arrêter',
				whatUses: 'Ce qui les utilise',
				replace: 'Remplacer',
				nothing: 'Rien',
				start: 'Redémarrer'
			},
			waits:
				'Elle attend la fin d’un déploiement en cours à cet endroit. Les conteneurs qui utilisent ces volumes sont arrêtés pendant ce temps.',
			submit: (volumes: string) => `Restaurer ${volumes}`,
			question: (volumes: string, app: string, environment: string) =>
				`Remplace **${volumes}** de ${app} en ${environment}.`,
			backedUpFirst: 'L’existant est sauvegardé d’abord.',
			lost: 'L’existant est perdu définitivement.',
			confirm: 'Les remplacer',
			started: 'La restauration a commencé.'
		}
	},

	settings: {
		general: 'Général',
		name: 'Nom',
		nameFixed: (name: string) => `**${name}**. Il fait partie de l’adresse et ne peut pas changer.`,
		withToken: 'avec un jeton',
		noGit: 'Non utilisé. Vous déployez des fichiers ou des archives.',
		removesGit: 'Enregistrer retire le dépôt et son jeton. Les déploiements passés restent.',
		saved: 'Enregistré.',
		redeploying: 'Enregistré. Le redéploiement avec ce changement est lancé.',
		environments: {
			production: 'Ce que voient vos visiteurs.',
			staging: 'Pour essayer d’abord.'
		},
		target: 'Cible',
		runsOn: 'Tourne sur',
		moves: (from: string, to: string) =>
			`checkship retire cet environnement de **${from}** et le déploie sur **${to}**. Son adresse change.`,
		moveVolumes: 'Déplacer aussi les volumes',
		volumesMove:
			'Ils sont sauvegardés, puis restaurés sur la nouvelle cible. L’application est absente pendant ce temps.',
		volumesStay:
			'La nouvelle cible démarre avec des volumes vides. Les anciens sont quand même sauvegardés avant d’être retirés.',
		saveAndMove: 'Enregistrer et déplacer',
		variables: 'Variables',
		variablesOf: (count: string, services: string) => `${count} pour ${services}`,
		none: 'Aucune',
		open: 'Ouvrir',
		domains: 'Domaines',
		noDomains: 'Seulement l’adresse donnée par checkship',
		remove: 'Supprimer cette application',
		removes: 'Les deux environnements, avec leurs volumes, déploiements et journaux.'
	},
	variablesPage: {
		title: (environment: string) => `Variables, ${environment}`,
		redeploys:
			'Elles passent avant le fichier compose. Enregistrer redéploie cet environnement avec elles.',
		later: 'Elles passent avant le fichier compose. Le premier déploiement les utilisera.',
		known: (services: string) => `Services du dernier déploiement : ${services}`,
		save: 'Enregistrer les variables',
		saveAndRedeploy: 'Enregistrer et redéployer',
		notYet: 'Pas encore enregistré'
	},
	domainsPage: {
		title: (environment: string) => `Domaines, ${environment}`,
		what: 'Vos propres noms pour cette application. L’adresse donnée par checkship continue de marcher.',
		ownProxy: {
			title: 'Pas sur cette cible',
			reason: (target: string) =>
				`**${target}** utilise votre propre proxy : checkship ne peut pas y envoyer un domaine. Ajoutez-le dans votre proxy, ou donnez une adresse à la cible pour que checkship en gère un.`,
			open: 'Ouvrir la cible'
		},
		refused: (count: number) =>
			`**Rien n’a été enregistré :** ${count > 1 ? `${count} domaines sont` : '1 domaine est'} à changer. La raison est sous chacun.`,
		which: 'Quel service répond',
		neverDeployed:
			'Pas encore déployée ici : checkship ne connaît pas ses services. Déployez une fois d’abord, ou nommez un service ci-dessous.',
		port: (port: number) => `Port ${port}, aussi à`,
		notDeployed: 'Pas encore déployé. S’il n’ouvre pas de port web, ses domaines sont ignorés.',
		main: 'Service principal : il a l’adresse courte.',
		mainDomain: 'Principal',
		addTo: (service: string) => `Ajouter un domaine à ${service}`,
		add: 'Ajouter',
		remove: (domain: string) => `Retirer ${domain}`,
		removed: (domain: string) =>
			`**${domain}** sera retiré à l’enregistrement. Supprimez aussi son enregistrement DNS chez votre fournisseur, pour que le nom ne pointe plus vers ce serveur.`,
		other: 'Un autre service',
		otherHint: 'Son nom comme dans le fichier compose.',
		otherName: 'Nom du service',
		addService: 'Ajouter',
		checkAgain: 'Vérifier',
		checking: 'Vérification...',
		checkFailed: 'Les domaines n’ont pas pu être vérifiés. Réessayez dans un instant.',
		save: 'Enregistrer et redéployer',
		saveOnly: 'Enregistrer les domaines',
		saving: (environment: string) =>
			`Enregistrer redéploie ${environment}. Vérifiez d’abord le DNS : Let’s Encrypt accepte 5 essais ratés par domaine et par heure.`,
		/** What is wrong with a name, as typed or as the server says. */
		problems: {
			required: 'Saisissez un domaine, comme shop.example.com.',
			notAName: 'Seulement le domaine : sans https://, port ni chemin.',
			wildcard: 'Les jokers comme *.example.com ne marchent pas encore. Ajoutez chaque nom.',
			ip: 'Une adresse IP n’est pas un domaine.',
			invalid: 'Ce n’est pas un nom de domaine valide.',
			twice: 'Il est déjà dans cette liste.',
			tooMany: 'C’est trop : 20 par service, 50 par environnement.',
			ofTarget:
				'Les noms sous l’adresse de la cible sont donnés par checkship. Prenez un domaine en dehors.',
			own: 'C’est l’adresse de checkship lui-même.',
			used: 'Une autre application l’utilise. Un domaine ne sert qu’une application.',
			needsProxy: 'Sa cible n’a pas d’adresse : checkship ne peut pas y envoyer un domaine.'
		},
		usedBy: (app: string) =>
			`L’application ${app} l’utilise. Un domaine ne sert qu’une application.`,
		serviceProblems: {
			noService: 'Saisissez le nom du service.',
			badService: 'Seulement des lettres, chiffres, points, - et _.',
			listed: 'Il est déjà dans la liste ci-dessus.'
		},
		/** The state of a domain, and what to do about it. */
		states: {
			unchecked: 'Pas encore vérifié',
			points_here: 'Pointe ici',
			certificate_ok: 'Fonctionne, en HTTPS',
			behind_cloudflare: 'Derrière Cloudflare',
			no_record: 'Pas d’enregistrement DNS',
			points_elsewhere: 'Pointe vers un autre serveur',
			unknown: 'DNS non vérifié',
			default_certificate: 'Certificat pas prêt',
			caa_blocks: 'CAA bloque le certificat',
			unreachable: 'Pas de réponse sur le port 443'
		},
		hints: {
			unchecked: 'Il est vérifié une fois enregistré.',
			points_here: 'Les visiteurs arrivent sur cette cible. Prêt à enregistrer.',
			certificate_ok: 'Le certificat vient de Let’s Encrypt et se renouvelle seul.',
			behind_cloudflare:
				'Normal avec Cloudflare. Si vous gérez l’enregistrement à la main, utilisez-y le mode Full (strict).',
			no_record: 'Créez l’enregistrement ci-dessous, puis vérifiez.',
			points_elsewhere: 'Changez l’enregistrement comme ci-dessous, puis vérifiez.',
			unknown: 'Le DNS n’a pas répondu. Réessayez dans un instant.',
			default_certificate: 'Visitez-le une fois, puis vérifiez.',
			caa_blocks:
				'Un enregistrement CAA n’autorise que d’autres autorités. Ajoutez-en un pour letsencrypt.org.',
			unreachable: 'Ouvrez le port dans le pare-feu de la cible.'
		},
		elsewhere: (found: string, here: string) =>
			`Le DNS donne ${found}, cette cible est ${here}. Changez l’enregistrement comme ci-dessous.`,
		caaAllows: (issuers: string) =>
			`Un enregistrement CAA n’autorise que ${issuers}. Ajoutez-en un pour letsencrypt.org.`,
		records: {
			title: 'À créer chez votre fournisseur DNS',
			name: 'Nom',
			type: 'Type',
			value: 'Valeur',
			copy: 'Copier',
			copyThis: (type: string, domain: string) => `la valeur ${type} pour ${domain}`,
			unknown: 'L’adresse de la cible',
			hint: 'Un nom comme shop.example.com pointe vers l’adresse donnée par checkship. Un nom nu comme example.com ne le peut pas : il reçoit les adresses du serveur. Un changement peut prendre quelques minutes.',
			cloudflare: 'Le faire avec Cloudflare'
		},
		how: {
			title: 'Comment ça marche, et ce que veut dire chaque état',
			steps: (environment: string) => [
				'Ajoutez le domaine sous le service qui doit répondre.',
				'Créez l’enregistrement affiché ici chez votre fournisseur DNS. L’état passe à Pointe ici.',
				`Enregistrez. ${environment} est redéployé avec, et HTTPS arrive à la première visite.`
			]
		}
	},
	cloudflare: {
		title: 'Avec Cloudflare',
		myself: 'Le faire moi-même',
		give: 'Donnez un jeton à checkship',
		giveHint:
			'Cloudflare s’ouvre avec les bonnes permissions déjà choisies. Créez le jeton, copiez-le et collez-le ici.',
		tokenName: (target: string) => `checkship, ${target}`,
		open: 'Ouvrir Cloudflare',
		token: 'Jeton d’API Cloudflare',
		tokenHint:
			'Il reste sur ce serveur, n’est envoyé qu’à Cloudflare et n’est plus jamais affiché. Vous pouvez le révoquer chez Cloudflare à tout moment.',
		connect: 'Connecter',
		connecting: 'Connexion...',
		keepToken: 'Garder le jeton actuel',
		connected: (account: string, zones: string) =>
			`Connecté à ${account}.${zones && ` Il peut gérer ${zones}.`}`,
		anotherToken: 'Utiliser un autre jeton',
		way: 'Comment les visiteurs doivent-ils arriver ?',
		tunnel: 'Tunnel',
		dns: 'Enregistrement DNS',
		recommended: 'conseillé ici',
		tunnelHint:
			'Pour une machine injoignable depuis internet, comme chez vous. Aucun port à ouvrir.',
		tunnelNotAllowed: 'Pas encore avec ce jeton.',
		dnsHint:
			'Pour un serveur avec une adresse publique et les ports 80 et 443 ouverts. HTTPS vient de Let’s Encrypt.',
		throughTunnel: 'Par un tunnel',
		withRecord: 'Avec un enregistrement DNS',
		changeWay: 'Changer',
		savesFirst:
			'Les domaines sont d’abord enregistrés. checkship ne touche qu’à ses enregistrements, et demande avant de remplacer un des vôtres.',
		setUp: 'Configurer et redéployer',
		settingUp: 'Configuration...',
		sets: 'checkship s’en occupe',
		firstTime: 'La première fois, cela peut prendre une minute ou deux.',
		tasks: {
			tunnel: 'Tunnel prêt',
			routes: 'Routes ajoutées',
			records: 'Enregistrements DNS créés',
			connector: 'Connecteur en marche',
			cleanup: 'Anciens enregistrements retirés'
		},
		live: 'est en ligne. Cloudflare peut mettre une minute à répondre partout.',
		outside: (domains: string) =>
			`**Pas dans ce compte Cloudflare : ${domains}.** checkship n’y touche pas. Réglez-le à la main, ou utilisez un jeton du compte qui l’a.`,
		problems: {
			empty: 'Collez d’abord le jeton.',
			cloudflare_token_invalid:
				'Ceci ne ressemble pas à un jeton Cloudflare. Copiez le jeton entier que Cloudflare affiche à sa création.',
			cloudflare_token_refused:
				'Cloudflare a refusé ce jeton. Il est peut-être expiré, révoqué ou limité à d’autres adresses IP.',
			cloudflare_unavailable: 'Cloudflare est injoignable. Réessayez dans un instant.',
			cloudflare_tunnel_not_allowed: 'Ce jeton ne peut pas créer de tunnel.',
			cloudflare_not_connected: 'Cette cible n’est plus connectée à Cloudflare. Collez un jeton.',
			cloudflare_automatic_proxy_only:
				'Cette cible utilise votre propre proxy : checkship ne peut pas y configurer Cloudflare.'
		},
		missing: (permission: string) => `**Il manque au jeton la permission ${permission}.**`,
		said: (answer: string) => `Cloudflare a répondu : « ${answer} ».`,
		fixToken: {
			open: 'Ouvrir My Profile, API Tokens',
			add: (permission: string) => `Modifiez ce jeton et ajoutez ${permission}.`,
			retry: 'Le jeton reste le même. Revenez ici et relancez.'
		},
		recordName: 'Nom',
		conflict: {
			exists: (domain: string, record: string) =>
				`**${domain} a déjà un enregistrement** que checkship n’a pas créé : ${record}. Gardez-le s’il sert à autre chose.`,
			readOnly: (domain: string) =>
				`**${domain} a besoin d’un enregistrement.** Ce jeton peut seulement lire le DNS : ajoutez-le à la main comme ci-dessous, ou ajoutez DNS : Edit au jeton.`,
			replace: 'Le remplacer',
			replacing: 'Remplacement...',
			keep: 'Le garder',
			kept: (domain: string) =>
				`${domain} garde son enregistrement et a été retiré de la liste. Enregistrez pour finir.`,
			byHand: 'Le faire à la main',
			onCloudflare: 'À la main, sur Cloudflare',
			open: (zone: string) => `Ouvrir les enregistrements DNS de ${zone}`,
			remove: (type: string, name: string) =>
				`Supprimez l’enregistrement ${type} nommé **${name}**. Si sa valeur est 100::, il veut dire aucun serveur : une redirection ou un Worker peut l’utiliser. Gardez-le alors et prenez un autre domaine.`,
			add: 'Ajoutez celui-ci :',
			itself: 'le domaine lui-même',
			target: 'Cible',
			theTarget: 'la cible',
			proxied: 'Activé, nuage orange',
			notProxied: 'Désactivé, nuage gris',
			check: 'Vérifier l’enregistrement'
		},
		inPlace: (domains: string) =>
			`${domains} : l’enregistrement est en place. checkship s’en occupe désormais.`
	},

	create: {
		crumb: 'Nouvelle',
		description: 'Donnez-lui un nom et un endroit où tourner. Vous la déployez à l’étape suivante.',
		noTarget: '**Il n’y a pas encore de cible.** Une application a besoin d’une machine.',
		newTarget: 'Nouvelle cible',
		name: 'Nom',
		nameHint: 'Il fait partie de l’adresse et ne pourra plus changer.',
		runsOn: (environment: string) => `${environment} tourne sur`,
		ownProxy: 'votre propre proxy',
		usesGit: 'Son code est dans Git',
		withoutGit: 'Sans Git, vous déployez un fichier compose ou une archive.',
		repository: 'Adresse du dépôt',
		token: 'Jeton d’accès',
		tokenHint: 'Seulement pour les dépôts privés. Comment l’obtenir :',
		tokenKept: 'Un jeton est enregistré. Laissez vide pour le garder.',
		tokenRemove: 'Retirer le jeton enregistré',
		tokenRemoved: 'Le jeton enregistré sera retiré à l’enregistrement.',
		tokenKeep: 'Le garder',
		submit: 'Créer l’application',
		created: 'Créée. Elle n’a encore rien à lancer.',
		addresses: 'Ses adresses',
		addressName: 'nom',
		inOwnProxy: 'À régler dans votre proxy',
		/** Before the name of an example address. */
		others:
			'Le premier service qui ouvre un port reçoit cette adresse. Les autres mettent leur nom devant, comme',
		problems: {
			noName: 'Donnez-lui un nom.',
			badName: 'Seulement des minuscules, chiffres, - et _.',
			staging: 'Il ne peut pas finir par -staging : checkship l’ajoute lui-même.',
			taken: (target: string) => `Une application de ${target} porte déjà ce nom.`,
			noRepository: 'Saisissez l’adresse du dépôt.',
			badRepository: 'Saisissez l’adresse complète, comme https://github.com/you/project.git.'
		}
	},
	variables: {
		title: 'Variables',
		service: 'Service',
		serviceHint: 'Nom dans le fichier compose',
		remove: (service: string) => `Retirer ${service}`,
		none: 'Aucune. Les services utilisent ce que dit le fichier compose.',
		add: 'Ajouter un service',
		readFile: 'Lire un fichier .env',
		orDrop: 'ou déposez-le ici',
		count: (count: number) => (count > 1 ? `${count} variables` : `${count} variable`),
		stray: (line: number) => `La ligne ${line} n’est pas NOM=valeur : elle est ignorée.`,
		problems: {
			unnamed: 'Nommez le service, comme dans le fichier compose.',
			repeated: 'Ce service est déjà au-dessus. Regroupez ses variables.'
		}
	},
	compose: {
		problems: {
			empty: 'Écrivez un fichier compose.',
			tabs: 'YAML n’accepte pas les tabulations. Utilisez des espaces.',
			noServices: 'Il faut une ligne « services: » avec au moins un service.'
		}
	},

	templates: {
		title: 'Modèles',
		description: (count: number) =>
			`${count} applications prêtes à l’emploi, déployées en une étape.`,
		all: 'Tous les modèles',
		search: 'Rechercher un modèle',
		category: 'Catégorie',
		allCategories: 'Toutes les catégories',
		categories: {
			monitoring: 'Surveillance',
			notes: 'Notes',
			developer: 'Outils de développement',
			security: 'Sécurité',
			notifications: 'Notifications',
			database: 'Bases de données et caches',
			email: 'E-mail',
			search: 'Recherche',
			storage: 'Stockage de fichiers',
			messaging: 'Messagerie',
			auth: 'Connexion et utilisateurs',
			backend: 'Backends et API'
		},
		noMatch: 'Aucun modèle ne correspond.',
		columns: {
			name: 'Nom',
			purpose: 'À quoi il sert',
			setup: 'Préparation'
		},
		ready: 'Prêt',
		needsSetup: 'À remplir',
		logos:
			'Les logos appartiennent à leurs projets et servent seulement à reconnaître l’application.',
		logo: (credit: string) => `Logo : ${credit}`,
		website: 'Site web',
		where: 'Où elle tourne',
		willBeAt: 'Elle sera à l’adresse',
		noPage: 'Elle n’a pas de page web. Vos applications s’y connectent.',
		needsHttps: (name: string) =>
			`**${name} a besoin de HTTPS.** Cette cible utilise http : la connexion ne marchera pas. Choisissez une autre cible.`,
		fill: 'À remplir',
		firstStart: (name: string) => `${name} les lit à son premier démarrage`,
		generate: 'Générer',
		generateAgain: (label: string) => `En créer un autre : ${label}`,
		ownProxy:
			'Cette cible utilise votre propre proxy. Saisissez l’adresse à laquelle elle répondra.',
		filled: 'Rempli pour vous',
		asVariables: 'Enregistré comme variables, modifiables ensuite',
		signIn: 'Comment se connecter',
		typedAbove: 'Ce que vous saisissez plus haut',
		findAgain: 'Vous le retrouverez sur la page de l’application.',
		onlyFirst: (name: string) => `${name} ne le lit qu’à son premier démarrage.`,
		connect: 'Depuis vos autres applications',
		address: 'Adresse',
		connection: 'Chaîne de connexion',
		connectHint: (target: string) =>
			`Fonctionne pour les applications de ${target} qui ouvrent un port.`,
		compose: 'Fichier compose',
		edited: 'modifié',
		sent: 'Ce qui est envoyé à la cible',
		restore: 'Reprendre le fichier du modèle',
		after: 'Une fois déployée',
		deploy: 'Déployer',
		reasons: {
			name: 'Corrigez le nom pour déployer.',
			empty: (count: number) =>
				`Remplissez ${count > 1 ? `${count} réglages` : '1 réglage'} pour déployer.`,
			wrong: 'Corrigez les réglages signalés pour déployer.',
			compose: 'Corrigez le fichier compose pour déployer.'
		},
		problems: {
			required: 'Obligatoire.',
			tooShort: (length: number) => `Au moins ${length} caractères.`,
			email: 'Saisissez une adresse e-mail, comme vous@example.com.',
			address: 'Saisissez l’adresse complète, avec https://.'
		},
		notQueued: (name: string) =>
			`**${name} a été créée, mais son premier déploiement n’a pas pu être mis en file.** Déployez-la d’ici.`
	},

	page: {
		loading: 'Chargement de l’application...',
		failed: 'L’application n’a pas pu se charger',
		failedReason: "checkship n'a pas répondu. L’application continue de tourner.",
		notFound: 'Application introuvable',
		notFoundReason: 'Elle a été supprimée, ou l’adresse est fausse.',
		tabs: {
			overview: 'Vue d’ensemble',
			deployments: 'Déploiements',
			compose: 'Fichier compose',
			logs: 'Journaux',
			backups: 'Sauvegardes',
			edit: 'Réglages'
		},
		visit: 'Ouvrir',
		visitSite: 'Ouvrir le site',
		deleting: 'Suppression',
		never: 'Jamais déployée',
		/** The state of each environment, in the header. */
		line: {
			succeeded: (environment: string, number: number) => `${environment} #${number} en ligne`,
			running: (environment: string, number: number) =>
				`#${number} se déploie en ${environment.toLowerCase()}`,
			waiting: (environment: string, number: number) =>
				`#${number} attend pour ${environment.toLowerCase()}`,
			cancelled: (environment: string, number: number) => `${environment} #${number} annulé`,
			failed: (environment: string, number: number) => `${environment} #${number} en échec`
		},
		gone: {
			title: 'Suppression en cours',
			reason:
				'checkship retire ses conteneurs, réseaux et volumes de chaque cible. Ensuite elle quitte la liste. Si vous avez demandé une sauvegarde, elle passe d’abord.'
		},
		first: {
			title: 'Faites le premier déploiement',
			reason: 'checkship la construit, la démarre sur sa cible et lui donne une adresse.'
		}
	},
	deploy: {
		title: 'Déployer',
		latest: (branch: string, environment: string) => `Dernier commit de ${branch}, ${environment}`,
		otherSource: 'Autre branche, fichier ou archive',
		fileOrArchive: 'Un fichier compose ou une archive',
		redeployNumber: (environment: string, number: number) => `Redéployer ${environment} #${number}`,
		redeploy: 'Redéployer',
		promote: 'Passer en production',
		promoting: 'Passage...',
		sending: 'Envoi...',
		notNow: 'Pas maintenant',
		/** Before and after what it was made from. */
		again: (number: number, environment: string) =>
			`Déploie à nouveau **#${number}** en ${environment}, depuis la même source :`,
		toProduction: (number: number) =>
			`Déploie à nouveau **#${number}**, en production, depuis la même source.`,
		insteadOf: (number: number) => `Les visiteurs le verront à la place de #${number}.`,
		waits: (number: number) => `Il attend la fin de #${number}.`,
		refusals: {
			branch: 'Cette branche n’est pas dans le dépôt.',
			remote: 'Le dépôt est injoignable. Vérifiez son adresse et son jeton dans les Réglages.',
			source: 'Celui-ci ne peut pas y être redéployé.',
			noGit: 'Cette application n’a pas de dépôt Git. Ajoutez-le dans les Réglages.'
		}
	},

	/** The names of pages below those of the tabs, in the header. */
	crumbs: {
		new: 'Nouveau',
		variables: 'Variables',
		domains: 'Domaines',
		newBackup: 'Sauvegarder',
		upload: 'Importer',
		backup: 'Sauvegarde',
		restore: 'Restaurer'
	},

	/** The first page of one application. */
	overview: {
		now: {
			running: (number: number, environment: string) =>
				`**#${number}** se déploie en ${environment}.`,
			waiting: (number: number, environment: string) =>
				`**#${number}** attend son tour en ${environment}.`,
			failed: (number: number) => `**#${number} a échoué.**`,
			keep: (number: number) => `Les visiteurs voient #${number} en attendant.`,
			still: (number: number) => `Les visiteurs voient toujours #${number}.`,
			follow: 'Suivre le journal',
			seeWhy: 'Voir pourquoi'
		},
		live: 'En ligne',
		/** After the number of the last one, when visitors get an older one. */
		last: {
			failed: (live: number) => `a échoué. Les visiteurs voient toujours #${live}.`,
			running: (live: number) => `arrive. Les visiteurs voient #${live} en attendant.`,
			waiting: () => 'attend son tour.',
			cancelled: () => 'a été annulé.'
		},
		nothing: {
			production:
				'Rien ici pour l’instant. Déployez quand une version est prête pour vos visiteurs.',
			staging: 'Rien ici pour l’instant. Essayez un changement ici avant vos visiteurs.'
		},
		deployTo: (environment: string) => `Déployer en ${environment}`,
		facts: {
			address: 'Adresse',
			also: 'Aussi à',
			outside: 'De l’extérieur',
			inside: 'Depuis vos applications',
			target: 'Cible',
			source: 'Source',
			deployed: 'Déployé',
			by: 'Par',
			last: '20 derniers'
		},
		noAddress: 'Aucune, aucun service n’ouvre de port',
		ownProxy: 'Dans votre proxy',
		took: (time: string) => `en ${time}`,
		deletedTarget: 'Cible supprimée',
		/** Why there is something to promote, or not. */
		promote: {
			soon: (number: number) => `#${number} pourra passer en production une fois en ligne.`,
			failed: (number: number) => `#${number} a échoué : rien de nouveau à passer en production.`,
			first: 'La production n’a encore rien. Passez-le quand il est prêt.',
			newer: (number: number) => `Plus récent que la production, qui a #${number}.`,
			same: (number: number) => `La production a la même version, avec #${number}.`,
			older: (number: number) => `La production est plus récente, avec #${number}.`
		},
		logs: 'Journaux',
		services: {
			title: 'Services',
			name: 'Nom',
			actions: 'Actions',
			notDeployed: 'Pas déployé',
			notPublic: 'Non public',
			default: 'Par défaut',
			copyAddress: (environment: string) => `Copier l’adresse, ${environment}`,
			copyImage: 'Copier le nom de l’image',
			copied: (value: string) => `Copié : ${value}`,
			refused: (value: string) => `Votre navigateur a refusé la copie. Voici : ${value}`
		},
		numbers: {
			deployments: (count: number): string => (count < 2 ? 'déploiement' : 'déploiements'),
			worked: 'réussis',
			usual: 'durée habituelle',
			recovery: 'd’un échec à un succès',
			noRecovery: 'échec à réparer',
			none: 'Aucun',
			before: (value: string) => `${value} les 30 jours d’avant`,
			period: 'en 30 jours',
			failed: 'Les chiffres n’ont pas pu se charger. Le reste de la page est à jour.'
		},
		latest: 'Derniers déploiements',
		seeAll: 'Tout voir',
		noGit: 'Pas de dépôt Git',
		created: 'Créée',
		createdBy: (person: string) => `par ${person}`
	},
	access: {
		title: 'Connexion et accès',
		notYet: (environment: string) =>
			`Pas encore déployée en ${environment}. Elle démarrera avec ceci.`,
		open: 'L’ouvrir',
		inside: 'Depuis vos applications',
		connection: 'Chaîne de connexion',
		outside: 'Hors de la cible',
		nothing: 'Rien à saisir depuis checkship.',
		unknown:
			'checkship ne reconnaît pas cette application comme un modèle : il ne peut pas montrer d’identifiant ni de mot de passe. S’il y en a, ils sont dans son fichier compose ou ses variables.',
		firewall: 'L’adresse extérieure marche si son port est ouvert dans le pare-feu de la cible.',
		firstStart: (name: string) =>
			`${name} ne les lit qu’à son premier démarrage. Ensuite, changez-les dans ${name}.`,
		edit: 'Modifier les variables'
	},

	deployments: {
		title: 'Déploiements',
		add: 'Nouveau',
		create: 'Nouveau déploiement',
		all: 'Tous les déploiements',
		choose: 'Choisissez-en un pour voir son journal et sa source.',
		count: (count: number) => (count < 2 ? `${count} déploiement` : `${count} déploiements`),
		loading: 'Chargement des déploiements...',
		failed: 'Les déploiements n’ont pas pu se charger',
		empty: 'Pas encore de déploiement',
		emptyReason: 'Chacun garde ici son journal et sa source, pour pouvoir y revenir.',
		search: 'Chercher par numéro, branche ou commit',
		searchHint: 'Numéro, branche, commit',
		environment: 'Environnement',
		both: 'Les deux',
		state: 'État',
		states: {
			any: 'Tous',
			succeeded: 'Réussis',
			failed: 'En échec ou annulés',
			running: 'En cours',
			waiting: 'En attente'
		},
		noMatch: 'Aucun déploiement ne correspond.',
		more: 'Afficher plus',
		loadingMore: 'Chargement...',
		shown: (count: number, all: number) => `${count} sur ${all}`,
		live: 'En ligne',
		liveNow: 'En ligne',
		nothing: 'Rien encore',
		sources: {
			raw: 'Fichier compose',
			archive: 'Archive'
		},
		notFound: 'Déploiement introuvable',
		notFoundReason: (app: string, number: string) => `${app} n’a pas de déploiement #${number}.`
	},
	deployment: {
		loading: 'Chargement du déploiement...',
		failed: 'Le déploiement n’a pas pu se charger',
		queued: 'mis en file',
		waited: 'd’attente',
		ran: 'd’exécution',
		soFar: 'jusqu’ici',
		ended: (time: string) => `fini à ${time}`,
		copyLink: (number: number) => `Copier le lien vers #${number}`,
		cancel: 'Annuler',
		cancelConfirm: 'Annuler le déploiement',
		cancelling: 'Annulation...',
		keep: 'Le garder',
		cancelWaiting: (number: number) =>
			`**#${number}** n’a pas démarré. Il ne sera pas lancé, et les suivants continuent normalement.`,
		cancelRunning: (number: number, environment: string) =>
			`**#${number}** s’arrête où il en est. Si des conteneurs étaient déjà remplacés, ${environment} peut rester à moitié à jour.`,
		goBack: (number: number) => `Redéployez #${number} pour revenir.`,
		tooLate: (number: number) =>
			`#${number} est déjà terminé : il ne peut plus être annulé. Rien n’a été arrêté.`,
		notLive: (number: number) => `#${number} est venu après et n’est pas en ligne.`,
		older: (environment: string) =>
			`Il est plus ancien. ${environment} a avancé, ses adresses ont pu changer.`,
		goTo: (number: number) => `Aller à #${number}`,
		wrong: 'Ce qui n’a pas marché',
		error: 'L’erreur',
		copyError: 'Copier l’erreur',
		wasCancelled: 'Il a été annulé',
		cancelledRunning:
			'Il a été arrêté en cours de route. Si quelque chose semble à moitié à jour, redéployez le précédent.',
		cancelledWaiting: 'Il a été annulé avant de démarrer. Rien n’a changé sur la cible.',
		/** Why it failed, and what to look at. */
		failures: {
			build: [
				'Le code ne s’est pas construit.',
				'Les dernières lignes du journal donnent l’étape et le fichier',
				'Corrigez, puis déployez la nouvelle version'
			],
			image: [
				'Une image n’a pas pu être récupérée.',
				'Le nom et le tag existent dans le registre',
				'Si elle est privée, son registre est ajouté dans Registres'
			],
			start: [
				'Docker n’a pas pu le construire ou le démarrer.',
				'Les dernières lignes du journal donnent la réponse de Docker',
				'Un port de la cible ne sert qu’à un service à la fois'
			],
			clone: [
				'Le dépôt n’a pas pu être lu.',
				'L’adresse est bonne et la branche existe toujours',
				'S’il est privé, le jeton des Réglages fonctionne toujours'
			],
			commit: ['Ce commit n’est pas dans la branche.', 'Il a été poussé, et pas remplacé depuis'],
			checkout: [
				'Le code de ce commit n’a pas pu être lu.',
				'Les dernières lignes du journal disent pourquoi',
				'Le serveur de checkship a de la place sur le disque'
			],
			noFile: [
				'Il n’y a pas de fichier compose dans la source.',
				'Il est à la racine et s’appelle compose.yml ou docker-compose.yml'
			],
			badFile: [
				'Le fichier compose contient une erreur.',
				'Le journal dit où. Indentez avec des espaces.'
			],
			archive: ['L’archive n’a pas pu être lue.', 'Refaites-la en .tar.gz, puis déployez-la'],
			disk: [
				'checkship n’a pas pu écrire les fichiers sur son disque.',
				'Le serveur de checkship a de la place sur le disque'
			],
			target: [
				'La cible n’est pas prête : sa configuration a échoué.',
				'La page de la cible dit ce qui ne va pas et permet de la reconfigurer'
			],
			targetBusy: [
				'La cible était encore en configuration.',
				'Attendez qu’elle soit prête, puis redéployez'
			],
			targetLost: [
				'checkship n’a pas pu joindre la cible.',
				'La machine est allumée et Docker y tourne',
				'La page de la cible dit ce qui ne va pas et permet de la reconfigurer'
			],
			moved: ['L’application a changé de cible.', 'Redéployez pour utiliser la nouvelle'],
			helper: [
				'L’image d’aide de checkship n’a pas pu être récupérée.',
				'La cible accède à internet'
			],
			restarted: ['checkship a redémarré pendant qu’il tournait.', 'Redéployez'],
			other: ['Il s’est arrêté avant la fin.', 'Les dernières lignes du journal disent pourquoi']
		},
		log: {
			title: 'Journal',
			label: 'Journal du déploiement',
			loading: 'Chargement du journal...',
			lost: 'Le journal n’a pas pu se charger. checkship réessaie tout seul.',
			failed: 'Le journal n’a pas pu se charger.',
			soon: 'Les lignes s’affichent ici dès qu’il démarre.',
			nothing: 'Rien n’a été écrit. Il a été annulé avant de démarrer.',
			none: 'Rien n’a été écrit.',
			search: 'Chercher dans ce journal',
			searchHint: 'Chercher, -mot pour cacher',
			onlyErrors: (count: number) =>
				count === 0 ? 'Erreurs seulement' : `Erreurs seulement, ${count}`,
			lines: (count: number) => (count < 2 ? `${count} ligne` : `${count} lignes`),
			linesOf: (count: number, all: number) => `${count} lignes sur ${all}`,
			levels: {
				step: 'étape',
				info: 'info',
				warn: 'attention',
				error: 'erreur'
			},
			noErrors: 'Aucune erreur dans ce journal.',
			noMatch: 'Aucune ligne ne correspond.',
			showAll: 'Afficher toutes les lignes',
			newest: 'Dernières lignes',
			live: 'En direct',
			reconnecting: 'Reconnexion',
			copy: 'Copier tout le journal',
			copied: 'Journal copié.',
			refused: 'Votre navigateur a refusé la copie. Téléchargez-le plutôt.',
			download: 'Télécharger',
			wrap: 'Couper les longues lignes',
			unwrap: 'Ne pas couper les longues lignes',
			compacted:
				'Les lignes de téléchargement changent sur place, une par couche d’image. Copier donne toutes les lignes écrites.'
		},
		way: {
			title: 'Son chemin',
			archive: 'Archive envoyée',
			gone: 'Elle n’existe plus',
			builds: 'Construit et démarre',
			building: 'Construit et démarre',
			open: 'Ouvert aux visiteurs',
			still: (number: number) => `Toujours #${number}`
		},
		services: 'Services',
		addresses:
			'La première est celle qu’ouvre le bouton du site. L’adresse par défaut marche toujours.'
	},
	newDeployment: {
		description: 'Il démarre après ce qui est déjà en file pour cet environnement.',
		where: 'Où',
		runsOn: (target: string, address: string) => `Tourne sur **${target}**, ${address}.`,
		replaces: (number: number) => `Remplace #${number}.`,
		first: 'Le premier ici.',
		what: 'Quoi',
		source: 'Source',
		kinds: {
			git: ['Git', 'Une branche ou un commit'],
			compose: ['Fichier compose', 'À coller ou à déposer'],
			archive: ['Archive', 'Votre dossier en .tar.gz']
		},
		branch: 'Branche',
		from: (repository: string) => `Depuis ${repository}`,
		commit: 'Commit',
		commitPlaceholder: 'Le dernier de la branche',
		commitHint: 'Un SHA complet ou court.',
		aCompose: 'un compose.yml',
		orWrite: 'Ou écrivez-le ci-dessous.',
		found: (services: string) => `Services : ${services}.`,
		opens: 'Un service qui ouvre un port reçoit une adresse.',
		anArchive: 'une archive .tar.gz',
		archiveHint: 'Avec le fichier compose à la racine.',
		script: 'Faire la même chose depuis un script',
		command: 'La commande',
		copyCommand: 'Copier la commande',
		key: 'Mettez votre clé (Réglages, Clé d’API) dans CHECKSHIP_KEY. Dans un pipeline, gardez-la dans les secrets de votre CI, jamais dans le code.',
		problems: {
			noBranch: 'Saisissez une branche.',
			badCommit: 'Des chiffres et des lettres de a à f, au moins 4.',
			noArchive: 'Choisissez une archive.',
			notArchive: 'Il faut un fichier .tar.gz.',
			tooLarge: 'Le serveur n’accepte pas une archive si grande.',
			badEntry:
				'Elle contient autre chose que des fichiers et des dossiers, ou un chemin qui en sort.'
		}
	},

	composePage: {
		what: (environment: string) =>
			`Ce que ${environment} fait tourner. Changez-le ici et déployez.`,
		file: 'Fichier compose',
		/** Where the text comes from. */
		from: {
			title: 'D’où il vient',
			runs: (environment: string) => `${environment} fait tourner ce fichier, de`,
			failed: 'Ce fichier n’a pas marché. Il vient de',
			pending: 'Ce fichier arrive, avec',
			git: (environment: string, branch: string) =>
				`${environment} se déploie depuis Git, branche **${branch}**. Son fichier compose est dans le dépôt. Modifiez-le là-bas et redéployez, ou écrivez-en un ici pour déployer un fichier compose à la place.`,
			archive: (environment: string) =>
				`${environment} se déploie depuis une archive. Son fichier compose est dedans. Envoyez une nouvelle archive, ou écrivez-en un ici pour déployer un fichier compose à la place.`,
			other: (environment: string, other: string) =>
				`Rien en ${environment} pour l’instant. Ceci part du fichier de ${other}.`,
			nothing: (environment: string) =>
				`Rien en ${environment} pour l’instant. Écrivez son fichier compose ici pour la déployer.`
		},
		template: (name: string) =>
			`Elle utilise le modèle ${name}. Ses variables passent avant ce qui est écrit ici.`,
		variables: 'Ouvrir les variables',
		services: 'Services',
		noServices: 'Écrivez un fichier compose pour voir ses services.',
		submit: (environment: string) => `Enregistrer et déployer en ${environment}`,
		changed: 'Modifié',
		reset: 'Rétablir',
		hint: 'Déployer remplace ce qui tourne. Le déploiement précédent reste dans Déploiements.',
		copy: 'Copier',
		copied: 'Fichier compose copié.',
		refused: 'Votre navigateur a refusé la copie. Téléchargez-le plutôt.',
		download: 'Télécharger'
	},

	logs: {
		services: 'Tous les services',
		service: 'Service',
		search: 'Chercher dans les lignes',
		searchHint: 'Chercher, -mot pour cacher',
		onlyErrors: 'Erreurs seulement',
		tail: 'Lignes à charger',
		last: (count: number) => `${count} dernières lignes`,
		containers: 'Conteneurs',
		/** How a container is. */
		states: {
			running: 'En service',
			healthy: 'En service, en bonne santé',
			unhealthy: 'En service, en mauvaise santé',
			starting: 'En service, contrôle en cours',
			restarting: 'Redémarre',
			exited: 'Arrêté',
			paused: 'En pause dans Docker',
			created: 'Créé, pas démarré',
			removing: 'Suppression',
			dead: 'Mort, Docker n’a pas pu le retirer'
		},
		exitedWith: (code: number) => `Arrêté avec le code ${code}`,
		outOfMemory: 'mémoire épuisée',
		restarts: (count: number) => (count === 1 ? '1 redémarrage' : `${count} redémarrages`),
		started: 'démarré',
		connecting: 'Connexion',
		connectingLong: 'Connexion aux conteneurs...',
		reconnecting: 'Reconnexion',
		live: 'En direct',
		paused: 'En pause',
		stopped: 'Arrêté',
		count: (shown: number, all: number) => `${shown} lignes sur ${all}`,
		pause: 'Pause',
		follow: 'Suivre',
		held: (count: number) => (count === 1 ? '1 nouvelle ligne' : `${count} nouvelles lignes`),
		menu: 'les journaux',
		copyAll: 'Tout copier',
		copyAllNote: (count: number) =>
			count === 1 ? 'La ligne affichée' : `Les ${count} lignes affichées, une par ligne`,
		copyOne: 'Copier sur une ligne',
		copyOneNote: 'Les lignes affichées, séparées par |',
		copied: (count: number) => (count === 1 ? '1 ligne copiée.' : `${count} lignes copiées.`),
		download: 'Télécharger',
		times: 'Afficher les heures',
		wrap: 'Couper les longues lignes',
		clear: 'Vider la vue',
		clearNote: 'Seulement ici. Docker garde les lignes.',
		copyLine: 'Copier cette ligne',
		lineCopied: 'Ligne copiée',
		list: 'Lignes du journal. Les flèches déplacent, Entrée copie une ligne.',
		cutLine: 'Ligne coupée à 64 Kio',
		dropped: 'Les lignes plus anciennes ont été retirées. checkship garde ici les 5 000 dernières.',
		noMatch: 'Aucune ligne ne correspond. Changez la recherche ou les filtres pour en voir plus.',
		showAll: 'Afficher toutes les lignes',
		none: 'Pas encore de lignes. Les nouvelles s’affichent ici dès qu’elles sont écrites.',
		allStopped:
			'**Tous les conteneurs sont arrêtés.** Voici leurs dernières lignes. La page reprend seule au prochain démarrage.',
		lost: 'La connexion a été perdue. Les lignes reprendront après la dernière.',
		fallback: 'Votre navigateur a refusé la copie. Faites Ctrl C.',
		done: 'Terminé',
		source: 'Lu depuis Docker tant que cette page est ouverte. checkship n’en garde pas de copie.',
		keys: 'Les flèches passent d’une ligne à l’autre, Entrée en copie une.',
		tooMany: 'Trop de journaux sont ouverts',
		tooManyReason:
			'Vous pouvez en suivre 3 à la fois. Fermez cette page dans une autre fenêtre, puis réessayez.',
		closed: 'Docker ne peut pas lire ces journaux',
		closedReason:
			'Les conteneurs utilisent un pilote de journaux qui ne garde pas de copie sur le serveur. Utilisez json-file, local ou journald.',
		drivers: 'À propos des pilotes de journaux',
		failed: 'Les journaux se sont arrêtés',
		failedReason: 'Un problème est survenu pendant la lecture. L’application continue de tourner.',
		nothing: 'Rien ne tourne encore ici',
		nothingReason: (environment: string) =>
			`Déployez en ${environment} pour voir ce qu’écrivent ses conteneurs.`
	}
};
