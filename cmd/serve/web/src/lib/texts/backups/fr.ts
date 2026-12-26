import type { BackupTexts } from './en';

const many = (count: number, one: string, more: string) => `${count} ${count < 2 ? one : more}`;
const count = (value: number) => many(value, 'sauvegarde', 'sauvegardes');
const copies = (value: number) => many(value, 'copie', 'copies');

export const backups: BackupTexts = {
	title: 'Sauvegardes',
	tabs: { overview: 'Vue d’ensemble', all: 'Toutes les sauvegardes', storage: 'Stockage' },
	storageDown: 'injoignable',
	storageMissing: 'pas configuré',
	create: 'Nouvelle sauvegarde',
	upload: 'Importer',
	count,
	copies,
	volumes: (value) => many(value, 'volume', 'volumes'),
	environments: (value) => many(value, 'environnement', 'environnements'),
	inEnvironment: { production: 'production', staging: 'staging' },
	loading: 'Chargement des sauvegardes...',
	failed: 'Les sauvegardes n’ont pas pu se charger',
	failedReason: 'checkship n’a pas répondu. Vos sauvegardes restent où elles sont.',
	deleted: '(supprimée)',

	triggers: {
		manual: 'À la main',
		upload: 'Importée',
		before_restore: 'Avant une restauration',
		before_delete: 'Avant une suppression',
		before_target_change: 'Avant un déplacement'
	},
	triggerNotes: {
		manual: 'Quelqu’un l’a demandée.',
		upload: 'Un fichier de votre ordinateur.',
		before_restore: 'Pour pouvoir annuler une restauration.',
		before_delete: 'Gardée quand une application est supprimée.',
		before_target_change: 'Avant de changer de cible.'
	},
	phases: {
		waiting: 'En attente',
		copying: 'Copie en cours',
		sending: 'Envoi au stockage',
		cancelled: 'Annulée',
		failed: 'En échec',
		onlyHere: 'Sur ce serveur seulement',
		both: 'À deux endroits',
		bothHere: 'Deux fois sur ce serveur',
		stored: 'Dans le stockage',
		local: 'Sur ce serveur'
	},
	restoreStates: {
		pending: 'En attente',
		running: 'Restauration',
		succeeded: 'Restaurée',
		failed: 'En échec',
		cancelled: 'Annulée'
	},
	errors: {
		target_connect_failed: [
			'La cible n’a pas répondu',
			'Vérifiez qu’elle est allumée, que Docker y tourne et que checkship peut s’y connecter, puis réessayez.'
		],
		volume_copy_failed: [
			'Un volume n’a pas pu être copié',
			'Regardez sa cible : Docker y a refusé de lire ou d’écrire le volume. Puis réessayez.'
		],
		server_disk_full: [
			'Il n’y a plus de place sur ce serveur',
			'Supprimez des sauvegardes ou des fichiers sur le serveur de checkship, puis réessayez.'
		],
		target_disk_full: [
			'Il n’y a plus de place sur la cible',
			'Libérez de la place sur le disque de la cible, puis réessayez.'
		],
		volume_shared: [
			'Une autre application utilise un de ces volumes',
			'Le remplacer changerait aussi cette application. Donnez à chacune son volume, ou laissez celui-ci de côté.'
		],
		volumes_half_replaced: [
			'Une restauration précédente a laissé les volumes à moitié remplacés',
			'Restaurez-les tous, ou restaurez la sauvegarde de sécurité de cette restauration.'
		],
		volume_not_found: [
			'Un de ces volumes n’existe plus',
			'Déployez l’application pour que ses volumes existent, ou choisissez-en d’autres.'
		],
		no_volumes: [
			'Cet environnement n’a aucun volume avec un nom',
			'Nommez un volume dans le fichier compose pour l’avoir dans les sauvegardes.'
		],
		helper_image_pull_failed: [
			'La cible n’a pas pu télécharger l’image qui copie les volumes',
			'Vérifiez son accès à Internet, ou choisissez une autre image avec les variables du serveur.'
		],
		checksum_mismatch: [
			'Le fichier n’est pas celui qui a été enregistré',
			'Il a changé ou s’est abîmé depuis. Prenez une autre sauvegarde.'
		],
		archive_damaged: [
			'Le fichier est abîmé',
			'Prenez-en une autre copie, ou une autre sauvegarde.'
		],
		archive_unpacked_too_large: [
			'Une fois ouvert, il est trop gros',
			'Une limite d’envoi plus haute (BACKUPS_MAX_UPLOAD_SIZE) permet aussi plus ici.'
		],
		unsafe_archive_entry: [
			'Il contient un lien ou un périphérique qui sort de son volume',
			'checkship ne fait jamais un tel fichier. Ne lui faites pas confiance.'
		],
		storage_not_ready: ['Le stockage est encore en préparation', 'Réessayez dans un instant.'],
		storage_unreachable: [
			'Le stockage n’a pas répondu',
			'Vérifiez qu’il est allumé, son adresse et son port.'
		],
		storage_certificate_invalid: [
			'Le certificat du stockage n’est pas valide',
			'Corrigez le certificat. Sans HTTPS, les clés et vos données passeraient en clair.'
		],
		storage_credentials_refused: [
			'Le stockage a refusé la clé d’accès ou son secret',
			'Copiez-les à nouveau chez votre fournisseur.'
		],
		storage_bucket_refused: [
			'Cette clé n’a pas accès à ce bucket',
			'Donnez à la clé le droit de lister, lire, écrire et supprimer dedans.'
		],
		storage_read_write_failed: [
			'Le stockage n’a pas rendu ce qui a été écrit',
			'Donnez à la clé le droit de lire, écrire et supprimer dans le bucket.'
		],
		storage_copy_incomplete: [
			'Le stockage n’a gardé qu’une partie du fichier',
			'Vérifiez qu’il lui reste de la place, puis renvoyez-le.'
		],
		backup_store_failed: [
			'Le stockage n’a pas accepté le fichier',
			'Vérifiez son bucket, sa place et les droits de sa clé.'
		],
		backup_not_finished: ['Cette sauvegarde est encore en cours', 'Attendez qu’elle soit finie.'],
		backup_not_restorable: ['Cette sauvegarde a échoué', 'Elle n’a rien à restaurer.'],
		backup_not_retryable: [
			'Elle est déjà en route',
			'Seule une sauvegarde en échec peut être réessayée.'
		],
		backup_already_started: ['Elle a déjà commencé', 'Elle ne peut plus être annulée.'],
		job_already_started: ['Elle a déjà commencé', 'Elle ne peut plus être annulée.'],
		backup_in_use: [
			'Une restauration utilise cette sauvegarde',
			'Attendez que cette restauration soit finie.'
		],
		server_reset: ['checkship a redémarré pendant ce temps', 'Réessayez.'],
		app_cleanup_requested: [
			'Cette application est en cours de suppression',
			'Choisissez-en une autre.'
		],
		target_cleanup_requested: ['Sa cible est en cours de suppression', 'Choisissez-en une autre.'],
		cancelled: ['Elle a été annulée', 'Rien n’a été copié.']
	},
	otherError: ['Elle s’est arrêtée sur une erreur', 'Les journaux de checkship en disent plus.'],

	reach: {
		title: 'Jusqu’où revenir en arrière',
		of: (recent, all) => `${recent} sur ${all}`,
		recent: (value) =>
			value < 2 ? 'a une sauvegarde de moins de 7 jours' : 'ont une sauvegarde de moins de 7 jours',
		ages: {
			day: 'moins d’un jour',
			week: 'moins d’une semaine',
			old: 'plus vieilles',
			never: 'jamais'
		},
		scale: ['30 jours', '14', '7 jours', '1 jour', 'Maint.'],
		never: 'Jamais sauvegardé',
		nothing: 'Aucun retour possible',
		first: 'La première',
		before: (age) => `Avant : ${age}`,
		lastFailed: 'Le dernier essai a échoué',
		backUp: 'Sauvegarder',
		backUpOf: (app, environment) => `Sauvegarder ${app}, ${environment}`,
		all: (value) => `Voir les ${value}`,
		legend:
			'Chaque point est une sauvegarde. La barre montre ce que vous perdriez en revenant en arrière maintenant.',
		point: (app, date, more) => `${app}, ${date}, ${more}`,
		pointFailed: 'en échec',
		reading: 'Lecture des volumes de vos applications...',
		unread: (value) =>
			value < 2
				? '1 environnement manque ici : sa cible n’a pas répondu.'
				: `${value} environnements manquent ici : leur cible n’a pas répondu.`,
		none: 'Aucune de vos applications ne garde de données dans un volume.',
		notLoaded: 'Les applications n’ont pas pu se charger. Le reste de la page est à jour.'
	},
	quick: {
		question: (app, environment, took) =>
			`Sauvegarde tous les volumes de **${app}** en ${environment}. Ses conteneurs s’arrêtent pendant la copie${took && `, environ ${took}`}.`,
		confirm: 'Sauvegarder',
		sending: 'Envoi...',
		choose: 'Choisir les volumes, ou ne rien arrêter'
	},
	attention: {
		title: 'À surveiller',
		storage: '**Le stockage est injoignable**',
		storageNote: 'Les nouvelles sauvegardes restent sur ce serveur en attendant.',
		seeWhy: 'Voir pourquoi',
		lastFailed: (app, environment) =>
			`La dernière sauvegarde de **${app}** en ${environment} a échoué`,
		notRunning: (services, app) =>
			`**${services}** de ${app} n’a pas redémarré après sa sauvegarde`,
		notRunningNote: 'Ses journaux disent pourquoi. Déployez-la à nouveau pour le démarrer.',
		openApp: 'Ouvrir l’application',
		details: 'Détails',
		onlyHere: (value) => `**${count(value)}** seulement sur ce serveur`,
		onlyHereNote: 'L’envoi au stockage a échoué.',
		former: (value) =>
			`**${copies(value)}** ${value < 2 ? 'ne peut pas quitter' : 'ne peuvent pas quitter'} l’ancien stockage`
	},
	now: {
		title: 'En ce moment',
		quiet: 'Rien en cours. Voici la dernière.',
		copying: (waiting) =>
			waiting > 0 ? `Copie en cours, ${waiting} en attente` : 'Copie en cours',
		waits: 'Elle attend son tour.',
		about: (duration) => `sur environ ${duration}`,
		longer: (duration) => `d’habitude ${duration}`,
		steps: 'Étapes',
		allVolumes: 'Tous les volumes',
		stopped: 'Conteneurs arrêtés',
		running: 'Conteneurs en marche',
		copied: 'Copiée ici',
		stored: 'Dans le stockage'
	},
	where: {
		title: 'Où sont les copies',
		here: 'Ce serveur',
		holds: (value, size) => `${copies(value)}, ${size}`,
		none: 'Pas encore de stockage',
		noneNote: 'Toutes les copies sont sur ce serveur',
		on: (target) => `Stockage sur ${target}`,
		settingUp: 'Configuration en cours',
		down: 'Injoignable',
		same: 'Toutes sur une seule machine',
		sameNote: 'Le stockage est aussi sur ce serveur',
		single: (value) => `${value} à un seul endroit`,
		singleNote: 'Perdre cet endroit, c’est les perdre.',
		both: 'Toutes à deux endroits',
		bothNote: 'Un endroit peut tomber sans perte.'
	},
	period: {
		backups: (value) => (value < 2 ? 'sauvegarde' : 'sauvegardes'),
		worked: 'réussies',
		usual: 'durée habituelle',
		room: 'pour toutes les copies',
		none: 'Aucune',
		grew: (size, days) => `${size} de plus qu’il y a ${days} jours`,
		same: 'N’a pas grandi',
		days: 'Jour par jour',
		runs: 'Sauvegardes',
		space: 'Espace utilisé',
		succeeded: 'Réussies',
		failed: 'En échec',
		stored: 'Stockage',
		here: 'Ce serveur',
		noneThatDay: 'aucune sauvegarde',
		failedOnes: (value) => `${value} en échec`,
		inStorage: (size) => `${size} dans le stockage`,
		onServer: (size) => `${size} ici`
	},
	size: {
		title: 'Ce qui prend la place',
		of: (size) => `sur ${size}`,
		others: (value) => many(value, 'autre application', 'autres applications')
	},
	why: { title: 'Ce qui les a lancées', none: 'Aucune sur cette période.' },
	empty: {
		title: 'Rien à sauvegarder pour l’instant',
		reason: 'Les sauvegardes copient les volumes de vos applications. Aucune n’a de volume.',
		apps: 'Voir les applications',
		upload: 'Importer une sauvegarde'
	},
	first: {
		title: 'Votre première sauvegarde',
		reason: (value) =>
			value < 2
				? '1 environnement garde des données, sans aucune copie.'
				: `${value} environnements gardent des données, sans aucune copie.`,
		storage: 'Choisissez un deuxième endroit',
		storageNote:
			'Sans lui, une copie est perdue avec ce serveur. Vous pouvez aussi le faire plus tard.',
		storageReady: 'Le stockage est prêt',
		storageReadyNote: 'Les copies y vont aussi.',
		setUp: 'Configurer le stockage',
		without: 'Sauvegarder sans',
		make: 'Sauvegardez une application',
		makeNote: (app, environment) => `${app} en ${environment}, par exemple.`,
		restore: 'Essayez de la restaurer',
		restoreNote: 'En staging, sans toucher à la production.',
		docs: 'Comment marchent les sauvegardes'
	},

	list: {
		search: 'Chercher une sauvegarde',
		searchHint: 'Nom, volume ou personne',
		app: 'Application',
		allApps: 'Toutes les applications',
		allEnvironments: 'Tous les environnements',
		state: 'État',
		allStates: 'Tous les états',
		states: {
			good: 'Réussies',
			single: 'À un seul endroit',
			failed: 'En échec',
			busy: 'Pas finies'
		},
		none: 'Aucune sauvegarde ne correspond',
		hidden: (value) =>
			value < 2
				? `${value} est masquée par les filtres.`
				: `${value} sont masquées par les filtres.`,
		empty: 'Pas encore de sauvegarde',
		emptyNote: 'Elles s’affichent ici dès que vous en faites une.',
		clear: 'Effacer les filtres',
		shown: (value, all) => `${value} sur ${all}`,
		more: 'Voir les plus vieilles',
		end: 'Elles sont toutes là.',
		open: 'Ouvrir'
	},

	restore: 'Restaurer',
	download: 'Télécharger',
	tryAgain: 'Réessayer',
	starting: 'Démarrage...',
	send: 'Envoyer au stockage',
	sendAgain: 'Renvoyer',
	sending: 'Envoi...',
	sent: 'Elle part vers le stockage.',
	cancel: 'Annuler la sauvegarde',
	cancelling: 'Annulation...',
	cancelled: 'La sauvegarde est annulée.',
	notFound: 'Sauvegarde introuvable',
	notFoundReason: 'Elle a été supprimée, ou l’adresse est fausse.',
	notLoaded: 'Cette sauvegarde n’a pas pu se charger',
	remove: {
		ask: 'Supprimer',
		question: (app, date) => `Supprime la sauvegarde de **${app}** du ${date}`,
		both: ', ici et dans le stockage. C’est définitif.',
		stored: ', dans le stockage. C’est définitif.',
		here: ', sur ce serveur. C’est définitif.',
		nowhere: '. C’est définitif.',
		last: (environment) => `**C’est la seule bonne en ${environment}.**`,
		confirm: 'Supprimer la sauvegarde',
		done: 'La sauvegarde est supprimée.',
		refused: (reason) => `Pas supprimée. ${reason}. La sauvegarde est toujours là.`
	},
	onlyHere: (reason) => `**Cette copie n’est que sur ce serveur.** ${reason}.`,
	notSent: '**Cette copie n’est que sur ce serveur.** Elle n’a jamais été envoyée au stockage.',
	former:
		'**Cette sauvegarde est encore dans l’ancien stockage.** Elle rejoint le nouveau d’elle-même.',
	formerFailed: (reason) =>
		`**Cette sauvegarde est encore dans l’ancien stockage.** Elle n’a pas pu être déplacée : ${reason}. checkship réessaie.`,
	lost: '**Cette sauvegarde est dans un stockage que checkship ne connaît plus.** Elle ne peut pas être restaurée tant qu’il n’est pas remis.',
	seeStorage: 'Voir le stockage',
	notRunning: (services) =>
		`**${services}** n’a pas redémarré après la copie. Ses journaux disent pourquoi.`,
	way: {
		title: 'Son chemin',
		now: 'En chemin',
		again: 'Les conteneurs redémarrent juste après.',
		runs: 'Les conteneurs tournent à nouveau.',
		file: 'Votre fichier',
		all: 'Tous les volumes',
		toCopy: 'À copier',
		copying: 'Copie',
		notCopied: 'Pas copiée',
		copied: 'Copiée et vérifiée',
		here: 'Une copie est ici',
		removed: 'Retirée après l’envoi',
		sending: 'Envoi',
		stored: 'Dans le stockage',
		notStored: 'Pas dans le stockage',
		notSent: 'Elle n’a pas été envoyée',
		noStorage: 'Aucun n’est réglé'
	},
	holds: {
		title: 'Ce qu’elle contient',
		willHold: (names) => `Elle contiendra ${names}.`,
		everything: 'tous les volumes',
		nothing: 'Rien. Elle a été annulée avant de commencer.',
		files: (value, isOne) => `${value} ${isOne ? 'fichier' : 'fichiers'}`,
		leftOut: 'Laissé de côté'
	},
	todo: { title: 'Que faire', untouched: 'L’application n’a pas été modifiée.' },
	around: {
		title: 'Avant et après',
		newest: 'C’est la plus récente',
		older: 'Plus vieille',
		newer: 'Plus récente',
		gone: 'Son application est supprimée, il n’y en aura pas d’autre. Vous pouvez la restaurer dans une autre application.'
	},
	restoredTo: {
		title: 'Restaurée vers',
		safety: 'Avec une sauvegarde de sécurité',
		noSafety: 'Sans sauvegarde de sécurité'
	},
	keepsPassword:
		'**Elle contient les données, pas le mot de passe.** La base garde celui qu’elle avait ce jour-là. Restaurée dans une autre application, celle-ci doit avoir le même.',
	details: {
		title: 'Détails',
		by: 'Demandée par',
		at: 'Demandée',
		took: 'Durée',
		from: 'Depuis',
		containers: 'Conteneurs',
		stopped: 'Arrêtés pendant la copie',
		running: 'Laissés en marche',
		checksum: 'la somme de contrôle',
		code: 'Code d’erreur'
	},
	restoring: {
		running: 'Restauration en cours',
		waiting: 'Une restauration attend',
		succeeded: 'Restaurée',
		failed: 'La restauration a échoué',
		leave: 'Vous pouvez quitter cette page. Elle continue.',
		waits: 'Elle démarre dès qu’aucun déploiement de cet environnement ne tourne.',
		done: 'L’application tourne à nouveau, avec les données de cette sauvegarde.',
		doneBut: (services) =>
			`Les données de cette sauvegarde sont là, mais ${services} ne reste pas en marche. Ses journaux disent pourquoi.`,
		untouched: (reason) => `${reason}. Rien n’a été remplacé.`,
		putBack: (reason) =>
			`${reason}. Ce qui s’y trouvait a été remis, et l’application tourne comme avant.`,
		stopped: (reason) =>
			`${reason}. Ce qui s’y trouvait n’a pas pu être remis non plus. L’application reste arrêtée, pour ne pas démarrer sur la moitié de ses données.`,
		steps: 'Étapes',
		checking: ['Fichier vérifié', 'SHA-256'],
		saving: ['Sauvegarde de sécurité', 'Pour revenir'],
		stopping: ['Arrêtée', ''],
		replacing: ['Volumes remplacés', ''],
		starting: ['Redémarrée', ''],
		puttingBack: 'Remise de ce qui s’y trouvait',
		undo: 'L’annuler',
		safety: 'Restaurer la sauvegarde de sécurité',
		cancel: 'Annuler la restauration',
		cancelled: 'La restauration est annulée. Rien n’a été remplacé.'
	},

	restorePage: {
		title: 'Restaurer une sauvegarde',
		into: 'Dans',
		choose: 'Choisissez une application',
		deleted: (app) => `**${app}** est supprimée. Choisissez l’application qui reçoit ses données.`,
		same: 'De retour à sa place. Ce qui s’y trouve est remplacé.',
		other: (app, environment) => `${app} en ${environment} n’est pas touchée.`,
		replaces: 'remplace celui qui s’y trouve',
		isNew: 'nouveau là-bas',
		snapshot: 'Sauvegarder d’abord ce qui s’y trouve',
		snapshotNote: 'Si la restauration échoue, checkship le remet de lui-même.',
		noSnapshot: 'Sans elle, aucun retour possible.',
		password: (date, app) =>
			`La base garde le mot de passe qu’elle avait le ${date}. Si ${app} en a un autre, changez-le là-bas après la restauration.`,
		submit: (volumes) => `Restaurer ${volumes}`,
		question: (volumes, app, environment) =>
			`Remplace **${volumes}** de **${app}** en ${environment}.`,
		savedFirst: 'Ce qui s’y trouve est d’abord sauvegardé.',
		lost: 'Ce qui s’y trouve est perdu.',
		confirm: 'Restaurer maintenant',
		sending: 'Envoi...',
		started: 'La restauration a commencé.',
		plan: 'Ce qui se passe',
		steps: {
			check: ['Vérifie le fichier', 'Qu’il est complet et inchangé'],
			save: ['Sauvegarde ce qui s’y trouve', 'Pour pouvoir revenir'],
			stop: ['Arrête l’application', ''],
			replace: ['Remplace les volumes', 'Aucun choisi'],
			start: ['La redémarre', '']
		},
		waits: 'Les déploiements de cet environnement attendent la fin.'
	},
	make: {
		title: 'Nouvelle sauvegarde',
		what: 'Une copie des volumes d’un environnement.',
		choose: 'Quoi sauvegarder',
		last: (age, size) => `Dernière sauvegarde ${age}, ${size}.`,
		never: 'Jamais sauvegardé avant.',
		usedBy: (services) => `Utilisé par ${services}`,
		notUsed: 'Aucun service ne l’utilise en ce moment',
		reading: 'Lecture des volumes...',
		unreachable: (target) =>
			`${target} n’a pas répondu : ses volumes ne peuvent pas être affichés.`,
		nothing: (environment) => `Rien en ${environment} ne garde de données dans un volume.`,
		stop: 'Arrêter ses conteneurs pendant la copie',
		stopped: 'Pour que tous les fichiers aillent ensemble.',
		stoppedFor: (took) => `Pour que tous les fichiers aillent ensemble. Arrêt d’environ ${took}.`,
		notStopped: 'Les fichiers modifiés pendant la copie peuvent ne pas aller ensemble.',
		notStoppedDatabase: 'Une base qui écrit pendant la copie peut ne pas redémarrer depuis elle.',
		submit: (volumes) => `Sauvegarder ${volumes}`,
		sending: 'Envoi...',
		where: 'Où elle va',
		on: (target) => `Sur ${target}`,
		here: 'Ce serveur',
		hereNote: 'Vérifiée, avec son SHA-256',
		noStorage: 'Pas encore de stockage',
		noStorageNote: 'La copie reste sur ce serveur seulement',
		second: 'Une deuxième copie',
		change: 'Changer le stockage',
		leftOut:
			'Laissés de côté : les dossiers de la cible, et les mots de passe et variables de l’application.'
	},
	notIn: (path, service) => `**Pas sauvegardé :** ${path} de ${service}.`,
	skipped: {
		bind: 'C’est un dossier du serveur, pas un volume. Nommez un volume dans le fichier compose pour l’inclure.',
		anonymous:
			'Son volume n’a pas de nom. Donnez-lui-en un dans le fichier compose pour l’inclure.',
		external: 'C’est un volume externe, créé hors de checkship.'
	},
	uploadPage: {
		title: 'Importer une sauvegarde',
		what: 'Un fichier téléchargé depuis checkship, ici ou sur un autre serveur.',
		file: 'un fichier de sauvegarde',
		hint: (size) => `.tar.gz, ${size} au plus`,
		belongs: 'Appartient à',
		choose: 'Choisissez une application',
		asWritten: 'Comme écrit dans le fichier',
		submit: 'Importer',
		sending: 'Envoi...',
		progress: 'Envoi',
		sent: (part, all) => `${part} sur ${all}`,
		checking: 'Vérification du fichier...',
		stop: 'Arrêter',
		added: 'La sauvegarde est ajoutée.',
		noFile: 'Choisissez le fichier d’une sauvegarde.',
		noApp: 'Choisissez l’application à laquelle elle appartient.',
		notBackup: 'Ce n’est pas une sauvegarde. Choisissez le fichier .tar.gz fait par checkship.',
		tooLarge: 'Trop gros pour ce serveur (BACKUPS_MAX_UPLOAD_SIZE).',
		plan: 'Ce qui se passe',
		steps: [
			['Le fichier est envoyé', 'Vous voyez où il en est'],
			['Il est vérifié', 'Ses liens, et sa taille une fois ouvert'],
			['Il rejoint la liste', 'Rien n’est encore restauré']
		]
	},

	storage: {
		failed: 'Les réglages du stockage n’ont pas pu se charger',
		working: 'Fonctionne',
		settingUp: 'Configuration en cours',
		down: 'Injoignable',
		noSecond: 'Pas de deuxième copie',
		moving: (value) => `Déplacement de ${copies(value)}`,
		problem: '**checkship ne peut pas joindre le stockage.**',
		problemNote:
			'Les nouvelles sauvegardes restent sur ce serveur, et partiront quand il remarchera. checkship continue d’essayer.',
		setUpFailed: '**Le stockage n’a pas pu être configuré.**',
		changeIt: 'Le modifier',
		tryNow: 'Essayer maintenant',
		volumes: 'Vos volumes',
		here: 'Ce serveur',
		second: 'Un deuxième endroit',
		notChosen: 'Pas encore choisi',
		soon: 'Bientôt prêt',
		settings: 'Réglages',
		where: 'Où vont les sauvegardes',
		setUp: 'Configurer',
		onlyHere: 'Ce serveur seulement',
		own: (target) => `Le stockage de checkship, sur ${target}`,
		keep: 'Garder une copie sur ce serveur',
		keeps: 'Oui. Restaurer est plus rapide, et il y a deux endroits.',
		keepsHere: 'Oui. Restaurer est plus rapide.',
		keepsNot: 'Non. Elle est retirée une fois dans le stockage.',
		keepOn: 'Chaque sauvegarde est alors à deux endroits.',
		keepOff: (value) =>
			`Les nouvelles sont retirées d’ici une fois dans le stockage. Les ${value} déjà là restent.`,
		saved: 'Enregistré.',
		savedMoving: 'Enregistré. Les copies rejoignent le nouvel endroit une par une.',
		formerTitle: 'Encore dans l’ancien stockage',
		formerBucket: 'Un stockage S3',
		formerLeft: (value) => `Encore ${copies(value)}`,
		formerOnTheWay: 'En route vers le nouvel endroit',
		formerNote:
			'Chaque copie y est retirée une fois arrivée au nouvel endroit. Laissez cet ancien stockage en marche jusque-là.',
		modes: {
			external: ['Stockage S3', 'Le plus sûr : loin de vos serveurs'],
			builtin: ['Une de vos cibles', 'checkship y fait tourner le stockage'],
			local: ['Ce serveur seulement', 'Pas de deuxième copie']
		},
		target: 'Cible',
		noTargets: 'Aucune cible n’est prête.',
		sameServer:
			'**Cette cible est ce serveur.** S’il est perdu, vos applications et toutes les copies le sont ensemble.',
		sameMachine:
			'**Ce stockage tourne sur ce serveur.** S’il est perdu, vos applications et toutes les copies le sont ensemble.',
		sameTarget: (value, target) =>
			`**${many(value, 'application garde aussi ses données', 'applications gardent aussi leurs données')} sur ${target}.** Si cette machine est perdue, les données et leurs copies le sont ensemble.`,
		apart: 'Aucune application n’y tourne : une perte n’emporte pas les deux.',
		provider: 'Fournisseur',
		otherProvider: 'Un autre',
		endpoint: 'Adresse',
		endpointHint: 'Sans https://',
		bucket: 'Bucket',
		bucketHint: 'Créé s’il n’existe pas',
		region: 'Région',
		accessKey: 'Clé d’accès',
		secretKey: 'Clé secrète',
		secretSaved: 'Enregistrée. Laissez vide pour la garder',
		prefix: 'Dossier dans le bucket',
		https: 'Utiliser HTTPS',
		noHttps: 'Les clés et les sauvegardes passent en clair.',
		pathStyle: 'Nom du bucket dans le chemin',
		pathStyleHint: 'La plupart des fournisseurs autres qu’AWS en ont besoin.',
		needed: 'Remplissez ce champ.',
		noProtocol: 'Seulement l’hôte et son port, sans https://.',
		test: 'Tester',
		testing: 'Test...',
		tests: {
			title: 'Test',
			answers: 'Il répond',
			signsIn: 'Connexion',
			bucket: 'Ouvre le bucket',
			files: 'Écrit, lit, supprime'
		},
		works: 'Ça marche. Un petit fichier a été écrit, lu et supprimé.',
		moveHere: (value, place) =>
			`${many(value, 'copie dans', 'copies dans')} ${place} ${value < 2 ? 'est ramenée' : 'sont ramenées'} sur ce serveur. Ensuite il n’y a plus de deuxième copie.`,
		moveThere: (value, place) =>
			`${many(value, 'copie dans', 'copies dans')} ${place} ${value < 2 ? 'part' : 'partent'} vers le nouvel endroit. Chacune y est retirée une fois arrivée.`,
		oldPlace: 'le stockage actuel',
		lost: {
			title: 'Si quelque chose est perdu',
			app: 'Une application casse',
			appNote: (value) =>
				value > 0
					? `Restaurez-la depuis ${value < 2 ? 'sa sauvegarde' : `l’une des ${count(value)}`}.`
					: 'Il n’y a pas encore de sauvegarde.',
			server: 'Ce serveur est perdu',
			serverDown: 'Ce qui est dans le stockage survit, mais il est injoignable.',
			serverSame:
				'Le stockage y tourne aussi : toutes les sauvegardes sont perdues avec lui. Choisissez une autre cible ou un stockage S3 ailleurs.',
			serverSurvive: (value, place, missing) =>
				`${copies(value)} dans ${place} ${value < 2 ? 'survit' : 'survivent'}.${missing > 0 ? ` ${missing} ${missing < 2 ? 'serait perdue' : 'seraient perdues'}.` : ''}`,
			serverAll: 'Toutes les sauvegardes sont perdues avec lui.',
			target: (name) => `${name} est perdue`,
			targetKept: (value) =>
				`${many(value, 'application y tourne', 'applications y tournent')} aussi. Il ne reste que les copies de ce serveur.`,
			targetGone: (value) =>
				`${many(value, 'application y tourne', 'applications y tournent')} aussi. Données et copies partent ensemble.`,
			storage: 'Le stockage est perdu',
			storageKept: (value) => `Il reste ${copies(value)} sur ce serveur.`,
			storageGone: 'Aucune copie n’est gardée sur ce serveur.',
			install: 'checkship est réinstallé',
			installNote:
				'Importez les fichiers à nouveau. Les mots de passe et variables n’y sont pas : gardez-les vous-même.'
		},
		images: 'Images que checkship utilise',
		helperImage: 'Pour copier les volumes',
		storageImage: 'Pour son propre stockage',
		imagesNote: 'On en change avec les variables du serveur.'
	}
};
