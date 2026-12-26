import type { Texts } from './en';

import { apps } from './apps/fr';
import { backups } from './backups/fr';
import { overview } from './overview/fr';

export const fr: Texts = {
	locale: 'fr',
	apps,
	backups,
	overview,
	signIn: {
		title: 'Connexion',
		heading: 'Connexion à checkship',
		description: "Utilisez l'e-mail et le mot de passe de votre compte.",
		email: 'Email',
		password: 'Mot de passe',
		submit: 'Se connecter',
		submitting: 'Connexion...',
		firstAccount: 'Nouvelle installation ? Le premier compte vient de',
		and: 'et',
		install: "Guide d'installation",
		problems: {
			email: 'Saisissez une adresse e-mail complète, comme nom@example.com.',
			password: 'Saisissez votre mot de passe.',
			credentials: "L'e-mail ou le mot de passe est incorrect.",
			offline: "checkship n'a pas répondu. Vérifiez que le serveur est démarré, puis réessayez.",
			failed: 'Un problème est survenu sur le serveur. Ses logs ont les détails.'
		}
	},
	signedOut: {
		ended: 'Cet appareil a été déconnecté. Reconnectez-vous pour continuer.',
		/** Before and after the seconds, which count down on their own. */
		wait: ['Cinq mots de passe faux de suite. Vous pourrez réessayer dans ', ' s.']
	},
	shell: {
		main: 'Principal',
		overview: "Vue d'ensemble",
		apps: 'Applications',
		targets: 'Cibles',
		failingTargets: (count: number) =>
			count === 1 ? '1 cible à vérifier' : `${count} cibles à vérifier`,
		registries: 'Registres',
		backups: 'Sauvegardes',
		jobs: 'Tâches',
		queuedJobs: 'tâches en attente',
		settings: 'Réglages',
		recent: 'Récentes',
		outcomes: {
			succeeded: 'Déployée',
			failed: 'Échec',
			running: 'Déploiement en cours',
			waiting: 'En attente',
			cancelled: 'Annulé'
		},
		documentation: 'Documentation',
		expand: 'Déplier la barre latérale',
		collapse: 'Réduire la barre latérale',
		openMenu: 'Ouvrir le menu',
		closeMenu: 'Fermer le menu',
		accountMenu: (email: string) => `Menu du compte ${email}`,
		apiKey: 'Clé API',
		theme: 'Thème',
		language: 'Langue',
		signOut: 'Se déconnecter',
		signingOut: 'Déconnexion...',
		signOutFailed: "checkship n'a pas répondu. Vous êtes toujours connecté."
	},
	actions: {
		tryAgain: 'Réessayer',
		tryingAgain: 'Nouvel essai...',
		cancel: 'Annuler',
		copied: 'Copié',
		show: 'Afficher',
		hide: 'Masquer',
		showField: (label: string) => `Afficher : ${label}`,
		offline: "checkship n'a pas répondu. Rien n'a été modifié.",
		failed: 'Un problème est survenu sur le serveur. Ses logs ont les détails.'
	},
	settings: {
		title: 'Réglages',
		description: 'L’aspect de checkship ici, et votre compte.',
		loading: 'Chargement des réglages...',
		failed: "Les réglages n'ont pas pu se charger",
		onThisPage: 'Sur cette page',
		search: 'Rechercher un réglage',
		clearSearch: 'Effacer la recherche',
		matching: (count: number, all: number) =>
			`${count} ${count === 1 ? 'section' : 'sections'} sur ${all} ${count === 1 ? 'correspond' : 'correspondent'}`,
		noMatch: (query: string) => `Aucun réglage ne correspond à « ${query} ».`,
		includes: 'Comprend : '
	},
	appearance: {
		title: 'Apparence',
		description: 'Appliquée tout de suite et gardée dans ce navigateur.',
		changed: (count: number) => `${count} ${count === 1 ? 'modifié' : 'modifiés'}`,
		unchanged: 'Ce sont les valeurs par défaut.',
		reset: 'Réinitialiser l’apparence',
		wasReset: 'Retour aux valeurs par défaut.',
		undo: 'Annuler',
		backTo: (option: string) => `Revenir à ${option}`,
		startFrom: 'Partir de',
		use: 'Utiliser',
		wasUsed: (preset: string) => `${preset} : activé.`,
		presets: {
			readable: {
				label: 'Plus lisible',
				description: 'Contraste élevé, grand texte Lisible, liens soulignés.'
			},
			dense: {
				label: 'Plus à l’écran',
				description: 'Petit texte, lignes compactes, barre réduite.'
			}
		},
		groups: {
			color: 'Couleur',
			text: 'Texte',
			layout: 'Mise en page',
			behavior: 'Comportement'
		},
		/** `keywords` are other words people search for. */
		choices: {
			theme: {
				label: 'Thème',
				description: 'Système suit votre ordinateur.',
				keywords: 'mode nuit',
				options: { dark: 'Sombre', light: 'Clair', system: 'Système' }
			},
			contrast: {
				label: 'Contraste',
				description: 'Élevé fait ressortir le texte, les lignes et les bordures.',
				keywords: 'accessibilité',
				options: { system: 'Système', standard: 'Standard', high: 'Élevé' }
			},
			text: {
				label: 'Taille du texte',
				description: 'Les boutons et les espaces suivent le texte.',
				keywords: 'zoom police',
				options: { default: 'Normale', small: 'Petite', large: 'Grande', larger: 'Très grande' }
			},
			font: {
				label: 'Police',
				description: 'Lisible est Atkinson Hyperlegible, conçue pour la basse vision.',
				keywords: 'caractères dyslexie',
				options: { geist: 'Geist', system: 'Système', legible: 'Lisible' }
			},
			links: {
				label: 'Liens soulignés',
				description: 'Pour les liens qui ressemblent à du texte, comme les noms d’applications.',
				keywords: 'souligner',
				options: { hover: 'Au survol', always: 'Toujours' }
			},
			density: {
				label: 'Densité',
				description: 'Compacte affiche plus de lignes à l’écran.',
				keywords: 'espace lignes',
				options: { comfortable: 'Confortable', compact: 'Compacte' }
			},
			width: {
				label: 'Largeur de page',
				description: 'Centrée garde des lignes courtes sur les grands écrans.',
				keywords: 'large',
				options: { full: 'Pleine', centered: 'Centrée' }
			},
			sidebar: {
				label: 'Barre latérale',
				description: 'Réduite, elle ne montre que les icônes. Les téléphones ont un menu.',
				keywords: 'menu navigation',
				options: { expanded: 'Dépliée', collapsed: 'Réduite' }
			},
			marks: {
				label: 'Repères',
				description: 'Le petit + au croisement des lignes d’une page.',
				keywords: 'grille',
				options: { shown: 'Visibles', hidden: 'Masqués' }
			},
			motion: {
				label: 'Animations',
				description: 'Réduites arrête les chargements animés, les dessins et les transitions.',
				keywords: 'mouvement',
				options: { system: 'Système', reduced: 'Réduites', full: 'Toutes' }
			},
			cursor: {
				label: 'Curseur sur les boutons',
				description: 'Les liens montrent toujours une main.',
				keywords: 'souris pointeur',
				options: { arrow: 'Flèche', hand: 'Main' }
			},
			dates: {
				label: 'Dates',
				description: 'Exactes montre la date et l’heure de votre fuseau horaire.',
				keywords: 'heure',
				options: { relative: 'Relatives', exact: 'Exactes' }
			}
		}
	},
	language: {
		title: 'Langue',
		description: 'Pour ce navigateur.',
		/** Search finds these too. */
		words: ['English', 'Français']
	},
	email: {
		title: 'Email',
		description: 'Ce avec quoi vous vous connectez.',
		words: ['Compte'],
		label: 'Email',
		current: 'Mot de passe actuel',
		why: 'Pour vérifier que c’est bien vous.',
		submit: 'Enregistrer l’e-mail',
		submitting: 'Enregistrement...',
		saved: 'E-mail enregistré. Utilisez-le à la prochaine connexion.',
		problems: {
			invalid: 'Saisissez une adresse e-mail complète, comme nom@example.com.',
			taken: 'Un autre compte utilise cet e-mail.',
			same: 'C’est déjà votre e-mail.'
		}
	},
	password: {
		title: 'Mot de passe',
		description: 'Vous restez connecté ici. Tous les autres appareils sont déconnectés.',
		words: ['Mot de passe actuel', 'Nouveau mot de passe'],
		current: 'Mot de passe actuel',
		next: 'Nouveau mot de passe',
		advice: 'Quelques mots à la suite se retiennent bien.',
		length: (count: number, min: number) =>
			`${count} ${count > 1 ? 'caractères' : 'caractère'} sur ${min}`,
		longEnough: 'Assez long',
		submit: 'Changer le mot de passe',
		submitting: 'Modification...',
		saved: 'Mot de passe changé. Tous les autres appareils sont déconnectés.',
		keyStillWorks: 'Votre clé API fonctionne toujours.',
		newKey: 'Créez-en une nouvelle',
		ifKnown: 'si quelqu’un connaissait votre mot de passe.',
		problems: {
			noCurrent: 'Saisissez votre mot de passe actuel.',
			wrongCurrent: "Ce n'est pas votre mot de passe actuel.",
			empty: 'Saisissez un nouveau mot de passe.',
			short: 'Utilisez au moins 15 caractères.',
			long: 'Choisissez-en un plus court : 72 lettres au plus, et les lettres accentuées comptent double.',
			current: 'C’est votre mot de passe actuel.',
			email: "N'utilisez pas votre e-mail comme mot de passe."
		},
		forgot: {
			title: 'Mot de passe actuel oublié ?',
			description:
				'Lancez ceci sur le serveur, dans le dossier de votre fichier compose. La commande demande un nouveau mot de passe et déconnecte tous les appareils.',
			command: 'Commande',
			copy: 'Copier la commande'
		}
	},
	devices: {
		title: 'Appareils',
		description:
			'Là où votre compte est connecté. Un appareil inutilisé pendant 14 jours est déconnecté.',
		words: ['Sessions actives', 'Déconnecter les autres appareils'],
		loading: 'Chargement des appareils...',
		failed: "Vos appareils n'ont pas pu se charger. checkship n'a pas répondu.",
		name: (browser: string, system: string) =>
			browser && system ? `${browser} sur ${system}` : browser || system || 'Navigateur inconnu',
		current: 'Cet appareil',
		active: 'Actif',
		signedIn: 'connecté',
		expires: (days: number) =>
			`Déconnecté dans ${days} ${days > 1 ? 'jours' : 'jour'} s’il ne sert pas`,
		alone: 'Aucun autre appareil n’est connecté.',
		signOut: 'Déconnecter',
		question: (name: string) =>
			`${name} est déconnecté tout de suite. La personne qui l'utilise devra se reconnecter.`,
		confirm: 'Déconnecter l’appareil',
		signingOut: 'Déconnexion...',
		done: (name: string) => `${name} est déconnecté.`,
		others: 'Déconnecter tous les autres',
		othersQuestion: (count: number) =>
			`${count} appareils sont déconnectés tout de suite. Celui-ci reste connecté.`,
		othersConfirm: 'Déconnecter les autres',
		othersDone: 'Tous les autres appareils sont déconnectés.'
	},
	apiKey: {
		title: 'Clé API',
		description: 'Permet à votre CI de déployer sans mot de passe.',
		words: ['Déployer depuis la CI', 'Régénérer la clé'],
		hidden: 'Clé masquée',
		show: 'Afficher la clé',
		copy: 'Copier la clé',
		ready: 'Nouvelle clé prête. Mettez-la à jour dans votre CI.',
		ci: 'Déployer depuis la CI',
		/** Before and after the name of the secret. */
		ciSteps: [
			'Enregistrez la clé sous',
			'dans les secrets de votre CI, puis envoyez cette requête.'
		],
		example: 'Exemple de requête',
		copyExample: 'Copier la requête',
		seen: 'Quelqu’un a vu la clé ?',
		regenerate: 'Régénérer',
		question:
			'L’ancienne clé cesse de fonctionner tout de suite. Chaque tâche de CI qui l’utilise échoue jusqu’à sa mise à jour.',
		confirm: 'Régénérer la clé',
		regenerating: 'Régénération...'
	},
	about: {
		title: 'À propos',
		description: 'Cette installation de checkship.',
		words: ['Version', 'Documentation', 'Stockage des sauvegardes'],
		version: 'Version',
		created: 'Compte créé',
		backups: 'Destination des sauvegardes',
		backupStorage: 'Stockage des sauvegardes',
		project: 'Projet',
		source: 'Code source',
		credits: 'Crédits'
	},
	common: {
		change: 'Modifier',
		close: 'Fermer',
		save: 'Enregistrer',
		saving: 'Enregistrement...',
		saved: 'Enregistré.',
		back: 'Retour',
		next: 'Suivant',
		delete: 'Supprimer',
		deleting: 'Suppression...',
		creating: 'Création...',
		newTab: ", s'ouvre dans un nouvel onglet",
		typeName: (name: string) => `Saisissez **${name}** pour confirmer`,
		mayBeDeleted: "L'élément a peut-être été supprimé.",
		notFound: 'Introuvable',
		copyThis: (name: string) => `Copier : ${name}`,
		actionsFor: (name: string) => `Actions pour ${name}`,
		environment: 'Environnement',
		optional: '(facultatif)',
		brokenHere: 'Bloqué ici',
		environments: { production: 'Production', staging: 'Staging' },
		applications: (count: number) => (count > 1 ? `${count} applications` : `${count} application`),
		environmentCount: (count: number) =>
			count > 1 ? `${count} environnements` : `${count} environnement`,
		ago: (duration: string) => `il y a ${duration}`
	},
	charts: {
		withKeys: (label: string) => `${label}, utilisez les flèches`,
		hint: 'Pointez un jour, ou utilisez les flèches.',
		asTable: 'Voir en tableau',
		asChart: 'Voir le graphique',
		day: 'Jour'
	},
	files: {
		choose: (what: string) => `Choisissez ${what}`,
		orDrop: 'ou déposez-le ici',
		remove: 'Retirer le fichier'
	},
	deployments: {
		title: 'Déploiements, 30 derniers jours',
		logs: 'Journaux',
		logsOf: (app: string) => `Journaux de ${app}`,
		byDay: 'Déploiements par jour',
		lastDays: '30 derniers jours',
		whatToShow: 'Quoi afficher',
		count: 'Déploiements',
		time: 'Durée',
		timeByDay: 'Durée des déploiements par jour',
		usual: 'Habituelle',
		slowest: 'La plus lente',
		took: (usual: string, slowest: string) => `${usual} d’habitude, ${slowest} au plus`,
		noneThatDay: 'aucun déploiement réussi',
		deployments: (count: number) => (count > 1 ? `${count} déploiements` : `${count} déploiement`),
		failed: (count: number) => `${count} en échec`,
		other: (count: number) => `${count} annulés ou en cours`,
		worked: 'Réussis',
		failedOnes: 'En échec',
		otherOnes: 'Autres',
		loading: 'Chargement des déploiements...',
		notLoaded: "Les déploiements n'ont pas pu se charger. checkship n'a pas répondu.",
		last: (count: number, failed: number) => `${count} derniers déploiements, ${failed} en échec`,
		status: {
			succeeded: (number: number) => `#${number} est en service`,
			failed: (number: number) => `#${number} a échoué`,
			running: (number: number) => `#${number} se déploie`,
			waiting: (number: number) => `#${number} attend`,
			cancelled: (number: number) => `#${number} a été annulé`
		},
		none: 'Pas encore déployée'
	},
	targets: {
		title: 'Cibles',
		add: 'Nouvelle',
		all: 'Toutes les cibles',
		description: 'Les machines où tournent vos applications.',
		search: 'Rechercher une cible',
		searchHint: 'Rechercher',
		noMatch: (query: string) => `Aucune cible ne correspond à « ${query} ».`,
		clearSearch: 'Effacer la recherche',
		loading: 'Chargement des cibles...',
		failed: "Les cibles n'ont pas pu se charger",
		failedReason: "checkship n'a pas répondu. Vos applications continuent de tourner.",
		empty: 'Ajoutez votre première cible',
		emptyReason: 'Une machine avec Docker pour vos applications : celle-ci, ou un serveur en SSH.',
		newTarget: 'Nouvelle cible',
		needs: "Ce qu'il faut au serveur",
		notFound: 'Cible introuvable',
		thisMachine: 'Cette machine',
		states: {
			ready: 'Prête',
			failed: 'Échec',
			configuring: 'Configuration',
			deleting: 'Suppression'
		},
		key: {
			runs: 'En service',
			failed: 'En échec',
			waits: 'En attente',
			note: 'Un conteneur par environnement.'
		},
		down: (name: string) => `**${name}** n'a pas pu être configurée. Ses déploiements échouent.`,
		seeWhy: 'Voir pourquoi',
		numbers: {
			readyOf: (count: number, all: number) => `${count} sur ${all}`,
			ready: 'prêtes',
			environments: (count: number) => (count > 1 ? 'environnements' : 'environnement'),
			deployments: (count: number) => (count > 1 ? 'déploiements' : 'déploiement'),
			period: 'en 30 jours',
			worked: 'réussis',
			failed: (count: number) => (count === 0 ? 'aucun échec' : `${count} en échec`),
			usual: 'durée habituelle',
			usualNote: 'la moitié est plus rapide'
		},
		byTarget: 'Déploiements par cible',
		workedShare: (share: string) => `${share} réussis`,
		noneYet: 'Aucun',
		overview: "Vue d'ensemble",
		settings: 'Réglages',
		setUp: 'Configurée',
		lines: {
			failed: "Les déploiements échouent tant que ce n'est pas corrigé.",
			configuring: "Les déploiements attendent qu'elle soit prête. En général, moins d'une minute.",
			deleting: "checkship retire ce qu'il a installé, puis elle quitte la liste."
		},
		again: 'Reconfigurer',
		settingUp: 'Configuration...',
		wrong: {
			title: "Ce qui n'a pas marché",
			hint: 'Vérifiez ceci, puis reconfigurez',
			error: 'Erreur',
			copy: "Copier l'erreur",
			unknown: "checkship n'a reçu aucune raison.",
			reach: (host: string, port: number) => `\`${host}\` répond sur le port ${port}`,
			key: (user: string) => `La clé publique est dans \`~${user}/.ssh/authorized_keys\``,
			docker: (user: string) => `\`${user}\` peut y utiliser Docker`,
			localDocker: 'Docker tourne sur cette machine',
			port: (port: string) =>
				`Un autre programme utilise déjà le port ${port}, dont le proxy a besoin`,
			findPort: (port: string) =>
				`Trouvez-le sur le serveur avec \`sudo ss -ltnp "sport = :${port}"\`, et arrêtez-le`,
			keepIt:
				"Ou gardez-le et dirigez le trafic vous-même : changez l'adresse pour **Je m'en charge**",
			download: 'Le serveur peut télécharger des images de Docker Hub',
			changeAddress: "Changer l'adresse"
		},
		apps: {
			title: 'Applications ici',
			none: "Rien n'est encore déployé ici. Choisissez cette cible dans les réglages d'une application."
		},
		reached: {
			title: 'Comment on y accède',
			byCheckship: 'Par checkship',
			byVisitors: 'Par vos visiteurs',
			ssh: (user: string, port: number) => `SSH, ${user}, port ${port}`,
			runs: 'Fait tourner les conteneurs',
			sameMachine: 'Sur la même machine',
			visitors: 'Visiteurs',
			proxy: 'Proxy',
			byProxy: 'Géré par checkship',
			ownProxy: 'Votre propre proxy',
			youRoute: 'Vous dirigez le trafic',
			tunnel: (connections: number) =>
				connections > 1 ? `Tunnel, ${connections} connexions` : `Tunnel, ${connections} connexion`,
			dns: 'Enregistrements DNS',
			noApps: "Aucune pour l'instant"
		},
		name: 'Nom',
		nameHint: 'Seulement pour vous. Rien ne change sur le serveur.',
		server: 'Serveur',
		serverFixed: (host: string) => `\`${host}\`, ne change pas. Pour déménager, ajoutez une cible.`,
		serverLocal: 'Cette machine, par son propre Docker.',
		userAndPort: 'Utilisateur et port',
		userPort: (user: string, port: number) => `\`${user}\`, port ${port}`,
		user: 'Utilisateur',
		userHint: 'Doit pouvoir utiliser Docker.',
		port: 'Port',
		privateKey: 'Clé privée',
		keySaved: "Enregistrée. Elle n'est plus jamais affichée.",
		keyNone: 'Aucune. checkship utilise sa propre configuration SSH.',
		keyReplace: 'Remplacer',
		keyAdd: 'Ajouter',
		keyHint:
			'Collez-la ou déposez le fichier. Sans clé, checkship utilise sa propre configuration SSH.',
		chooseFile: 'Choisir un fichier',
		address: 'Adresse',
		addressAuto: (host: string) => `\`*.${host}\`, checkship gère le proxy`,
		addressOwn: 'Vous dirigez le trafic.',
		overviewAddress: {
			root: (address: string) => `Les applications s'ouvrent sur \`${address}\`.`,
			none: "Les applications ne reçoivent pas d'adresse de checkship. Vous dirigez le trafic.",
			set: 'Choisir une adresse'
		},
		proxies: {
			checkship: ["checkship s'en charge", 'Une adresse par application.'],
			own: ["Je m'en charge", 'Pas de proxy de checkship.']
		},
		root: 'Adresse racine',
		rootHint: 'Chaque application reçoit un nom devant.',
		rootPreview: (address: string) => `**storefront** reçoit \`${address}\``,
		rootDns: (host: string) => `Dirigez \`*.${host}\` vers le serveur dans votre DNS.`,
		rootMade: {
			sslip:
				"sslip.io, un service gratuit, trouve le serveur grâce à l'adresse IP dans le nom. Sans chiffrement, donc certains navigateurs demandent confirmation avant de l'ouvrir. Utilisez votre propre domaine pour https.",
			localhost: "Ne s'ouvre que dans un navigateur de cette même machine."
		},
		elsewhere: (host: string, opened: string) =>
			`**Les applications ne s'ouvriront pas d'ici.** Leur nom vient devant \`${host}\`, mais vous avez ouvert checkship sur \`${opened}\`.`,
		filledIn: (opened: string) =>
			`Remplie pour vous, car vous avez ouvert checkship sur \`${opened}\`. Changez-la si vos visiteurs en utilisent une autre.`,
		openedAt: (opened: string) => `Vous avez ouvert checkship sur \`${opened}\`.`,
		noDomain: 'Pas de domaine ?',
		use: (address: string) => `Utiliser ${address}`,
		reconfigures: 'Reconfigure la cible. Les déploiements attendent.',
		addressMoves:
			"Les applications y passent aussitôt, et ne répondent plus à l'ancienne adresse. Changez-la aussi dans leurs variables, si elles l'utilisent.",
		addressStarts:
			'Les applications déjà lancées reçoivent leur adresse à leur prochain déploiement.',
		nameSaved: 'Nom enregistré.',
		savedAgain: 'Enregistré. La cible est en cours de reconfiguration.',
		cloudflare: {
			connected: (account: string, domains: number) =>
				`Connecté à ${account}, ${domains} ${domains > 1 ? 'domaines' : 'domaine'}`,
			show: 'Voir',
			tunnel: 'Tunnel',
			healthy: (connections: number) =>
				`Actif, ${connections} ${connections > 1 ? 'connexions' : 'connexion'}`,
			degraded: 'Certaines connexions sont coupées',
			down: 'Non connecté',
			noTunnel: 'Aucun, les visiteurs passent par des enregistrements DNS',
			may: 'Le jeton peut modifier',
			mayBoth: 'Les tunnels et les enregistrements DNS',
			mayDns: 'Les enregistrements DNS',
			domains: 'Domaines',
			records: 'Enregistrements',
			none: 'Aucun',
			disconnect: 'Déconnecter',
			question:
				'checkship supprime le tunnel et les enregistrements DNS créés par lui, et oublie le jeton.',
			affected: (domains: string) =>
				`Les visiteurs de ces domaines voient une erreur tant que vous ne les dirigez pas ailleurs : ${domains}.`,
			confirm: 'Déconnecter Cloudflare',
			disconnecting: 'Déconnexion...',
			done: 'Cloudflare est déconnecté.'
		},
		remove: {
			title: 'Supprimer cette cible',
			used: (count: number) =>
				count > 1
					? `${count} applications y sont déployées.`
					: `${count} application y est déployée.`,
			free: "Rien n'y est déployé.",
			busy: "Attendez qu'elle soit configurée.",
			inUse: "Une application y est déployée maintenant. Déplacez-la d'abord vers une autre cible.",
			backups: "Cette cible garde vos sauvegardes. Choisissez d'abord un autre endroit pour elles.",
			move: (count: number) =>
				`Déplacez d'abord ${count > 1 ? 'ces applications' : 'cette application'} vers une autre cible.`,
			alsoBackups: 'Cette cible garde aussi vos sauvegardes.',
			backupStorage: 'Ouvrir le stockage des sauvegardes',
			remote: 'Le proxy et les réseaux créés par checkship y sont supprimés. Le serveur reste.',
			local:
				'Le proxy et les réseaux créés par checkship sont supprimés. Cette machine reste comme elle est.',
			confirm: 'Supprimer la cible',
			done: (name: string) => `${name} est supprimée.`
		},
		create: {
			description: 'Une machine avec Docker pour vos applications.',
			steps: 'Étapes',
			soFar: "Votre cible jusqu'ici",
			notYet: 'Pas encore',
			remote: ['Un autre serveur', 'Linux avec Docker, en SSH.'],
			local: ['Cette machine', 'Rien à préparer.'],
			localTaken: (name: string) => `Déjà ajoutée : ${name}.`,
			hostHint: 'Un nom ou une adresse IP. Ne pourra plus changer.',
			nameHint: 'Seulement pour vous. Vous pourrez le changer.',
			then: [
				'checkship se connecte et prépare Docker',
				'Il lance le proxy',
				"La cible est prête, en général en moins d'une minute"
			],
			submit: 'Créer la cible'
		},
		problems: {
			noHost: "Saisissez le nom ou l'adresse IP du serveur.",
			badHost: "Seulement le nom ou l'adresse IP, comme server.example.com.",
			knownHost: 'Une autre cible utilise déjà ce serveur.',
			noUser: 'Saisissez un utilisateur.',
			badPort: 'De 1 à 65535.',
			badKey: "Ce n'est pas une clé privée. Collez tout le fichier, depuis la première ligne.",
			badUrl: 'Saisissez une adresse complète, comme https://apps.example.com.',
			ipUrl: "Les applications reçoivent un nom devant, ce qu'une adresse IP ne permet pas.",
			knownUrl: 'Une autre cible utilise cette adresse.',
			noName: 'Donnez-lui un nom.'
		}
	},
	registries: {
		title: 'Registres',
		add: 'Nouveau',
		description: "D'où viennent les images privées. Les publiques n'ont besoin de rien ici.",
		loading: 'Chargement des registres...',
		failed: "Les registres n'ont pas pu se charger",
		empty: 'Ajoutez un registre privé',
		emptyReason: 'Seulement pour les images privées. Les publiques fonctionnent sans.',
		newRegistry: 'Nouveau registre',
		notFound: 'Registre introuvable',
		all: 'Tous les registres',
		signedInAs: (user: string) => `Avec ${user}`,
		noSignIn: 'Sans connexion',
		other: 'Autre',
		arrive: {
			title: 'Comment les images arrivent',
			private: 'Registre privé',
			keeps: 'Garde les images',
			signsIn: 'Se connecte pour vous',
			signsInAs: (user: string) => `Se connecte avec ${user}`,
			noSignIn: 'Sans connexion',
			targets: 'Toutes les cibles',
			pulls: 'Les tirent et les lancent'
		},
		addOne: 'En ajouter un',
		settings: 'Réglages',
		name: 'Nom',
		namePlaceholder: 'Registre du bureau',
		address: 'Adresse',
		signIn: 'Connexion',
		signInSaved: (user: string) => `${user}, le jeton est enregistré et jamais affiché`,
		signInNone: 'Aucune',
		withToken: ['Avec un jeton', 'Pour les images privées.'],
		without: ['Sans', 'Tout le monde peut tirer.', "Supprime l'actuelle."],
		user: "Nom d'utilisateur",
		token: 'Mot de passe ou jeton',
		keepToken: "Laissez vide pour garder l'actuel.",
		fromNextDeployment: 'Utilisé dès le prochain déploiement.',
		remove: {
			title: 'Supprimer ce registre',
			description: 'Les applications déjà lancées continuent de tourner.',
			question: 'Les déploiements qui ont besoin de ses images privées échoueront désormais.',
			confirm: 'Supprimer le registre',
			done: (name: string) => `${name} est supprimé.`
		},
		create: {
			description: 'Choisissez-en un, le reste se remplit.',
			registry: 'Registre',
			needsSignIn: 'Une connexion est nécessaire',
			submit: 'Créer le registre',
			done: "Créé. Les déploiements peuvent l'utiliser.",
			getToken: 'Obtenir un jeton',
			open: (name: string) => `Ouvrir ${name}`,
			onlyReads: "checkship ne fait que lire les images, et n'affiche plus jamais le jeton.",
			onlyPublic: 'Seules les images ouvertes à tous fonctionneront.'
		},
		kinds: {
			docker: {
				user: "Votre nom d'utilisateur Docker.",
				steps: [
					"Ouvrez vos jetons d'accès",
					'Créez-en un en lecture seule',
					"Copiez-le, il n'est affiché qu'une fois"
				]
			},
			github: {
				user: "Votre nom d'utilisateur GitHub.",
				steps: [
					'Ouvrez vos jetons classiques',
					'Cochez seulement `read:packages`',
					"Copiez-le, il n'est affiché qu'une fois"
				]
			},
			gitlab: {
				user: "Le nom d'utilisateur du jeton de déploiement.",
				steps: [
					'Ouvrez les réglages de votre projet',
					'Ajoutez un jeton avec `read_registry`',
					"Copiez son nom d'utilisateur et son jeton"
				]
			},
			quay: {
				user: 'Le compte robot, comme acme+deploy.',
				steps: [
					'Créez un compte robot',
					'Donnez-lui Read sur vos dépôts',
					'Copiez son nom et son jeton'
				]
			},
			other: {
				user: "Le nom d'utilisateur connu du registre.",
				steps: ["Utilisez l'adresse donnée à `docker login`", 'Préférez un jeton en lecture seule']
			}
		},
		problems: {
			noName: 'Donnez-lui un nom.',
			badUrl: 'Saisissez une adresse complète, comme https://registry.example.com.',
			knownUrl: 'Ce registre est déjà dans la liste.',
			noUser: "Saisissez un nom d'utilisateur.",
			noToken: 'Saisissez un mot de passe ou un jeton.'
		}
	},
	jobs: {
		title: 'Tâches',
		queue: 'La file',
		live: 'Ce que checkship fait maintenant.',
		paused: 'En pause. Rien ne bouge sur cette page.',
		pause: 'Pause',
		resume: 'Reprendre',
		loading: 'Chargement des tâches...',
		failed: "Les tâches n'ont pas pu se charger",
		empty: 'La file est vide',
		emptyReason:
			"Tout est terminé. Les déploiements et sauvegardes s'affichent ici tant qu'ils tournent.",
		count: (count: number) => (count > 1 ? `${count} tâches` : `${count} tâche`),
		more: (count: number) => `En afficher ${count} de plus`,
		loadingMore: 'Chargement...',
		kinds: {
			deploy: 'Déploiement',
			configure_target: 'Configuration de cible',
			cleanup_app: 'Nettoyage',
			delete_app: "Suppression d'application",
			cleanup_target: 'Nettoyage de cible',
			delete_target: 'Suppression de cible',
			backup_volumes: 'Sauvegarde de volumes',
			restore_volumes: 'Restauration de volumes',
			store_backup: "Copie d'une sauvegarde",
			move_backups: 'Déplacement des sauvegardes',
			configure_storage: 'Configuration du stockage',
			sync_cloudflare: 'Mise à jour de Cloudflare',
			disconnect_cloudflare: 'Retrait de Cloudflare',
			other: 'Tâche'
		},
		states: { running: 'En cours', failed: 'Nouvel essai', waiting: 'En attente' },
		numbers: { running: 'en cours', failed: 'en nouvel essai', waiting: 'en attente' },
		nothing: {
			running: 'rien en ce moment',
			failed: 'aucun échec',
			waiting: "rien n'attend"
		},
		oldest: (duration: string) => `la plus ancienne, il y a ${duration}`,
		nextTry: (duration: string) => `Prochain essai dans ${duration}`,
		tryingNow: 'Essai en cours',
		now: 'maintenant',
		upNext: 'La suivante',
		runningNow: 'En cours',
		thenThis: 'Puis celle-ci',
		done: 'Cette tâche est terminée',
		doneReason: 'Elle a quitté la file.',
		doneShort: 'Terminée',
		seeQueue: 'Voir la file',
		open: {
			deployment: 'Ouvrir le déploiement',
			app: "Ouvrir l'application",
			target: 'Ouvrir la cible',
			backups: 'Ouvrir les sauvegardes'
		},
		cancel: 'Annuler la tâche',
		cancelling: 'Annulation...',
		cancelQuestion: (name: string) =>
			`**${name}** quitte la file et ne sera pas lancée. Ce qu'elle a déjà fait reste.`,
		keep: 'La garder',
		cancelled: (name: string) => `${name} a quitté la file.`,
		gone: "Elle n'est plus dans la file.",
		started: 'Elle a déjà commencé et ne peut plus être arrêtée.',
		why: 'Pourquoi elle a échoué',
		whyTarget: (target: string) =>
			`${target} n'a pas pu être configurée : rien ne peut s'y exécuter.`,
		whyOther: 'checkship a reçu cette réponse :',
		error: 'Erreur',
		copyError: "Copier l'erreur",
		retries: 'checkship réessaie toutes les 15 secondes.',
		fixFirst: (target: string) => `Réparez d'abord ${target}`,
		stands: 'Où elle en est',
		mustFinish: "Doit finir d'abord",
		thisJob: 'Cette tâche',
		setsUp: 'La configure',
		runsThere: "S'y exécute",
		itsTarget: 'Sa cible',
		queued: 'mise en file',
		toNextTry: 'avant le prochain essai',
		ahead: 'avant elle',
		aheadNone: "démarre dès qu'il y a de la place",
		rules: 'Règles',
		rule: {
			keepsOrder: "En cas d'échec, les suivantes de son groupe attendent",
			waits: 'Passe après les autres tâches de la même ressource',
			cancellable: "Vous pouvez l'annuler tant qu'elle attend",
			replaced: 'Une demande plus récente la remplace'
		},
		details: 'Détails techniques',
		group: 'Groupe',
		resource: 'Ressource',
		data: 'Données',
		copyData: 'Copier les données'
	},
	notFound: {
		title: 'Page introuvable',
		description: "L'adresse est peut-être mal saisie, ou la page a été supprimée.",
		action: "Aller à la vue d'ensemble"
	},
	crashed: {
		title: "checkship s'est arrêté ici",
		description:
			'Un problème est survenu dans le navigateur. Vos applications continuent de tourner.',
		action: 'Recharger',
		pending: 'Rechargement...'
	}
};
