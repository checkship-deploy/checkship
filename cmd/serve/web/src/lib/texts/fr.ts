import type { Texts } from './en';

export const fr: Texts = {
	locale: 'fr',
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
