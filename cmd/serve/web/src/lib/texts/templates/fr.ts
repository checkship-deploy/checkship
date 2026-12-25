import type { TemplateText } from '.';

export const fr: Record<TemplateText, string> = {
	'uptime_kuma.description':
		'Surveille vos sites, API et services et vous alerte quand ils tombent.',
	'uptime_kuma.after':
		'Ouvrez-la et créez votre compte administrateur : Uptime Kuma le demande à la première visite.',
	'memos.description': 'Un espace léger pour vos notes et billets courts, stockés dans SQLite.',
	'memos.after': 'Ouvrez-la et inscrivez-vous. Le premier compte créé administre l’instance.',
	'memos.instance_url': 'URL de l’instance',
	'gitea.description': 'Git auto-hébergé avec pull requests, tickets et paquets.',
	'gitea.after':
		'Ouvrez-la pour lancer l’installateur et créer le compte administrateur. Le clonage passe par HTTPS ; SSH est désactivé.',
	'gitea.root_url': 'URL racine',
	'vaultwarden.description':
		'Un serveur léger pour les applications Bitwarden : mots de passe, notes et clés d’accès.',
	'vaultwarden.after':
		'Créez votre compte dans le coffre web, puis désactivez les inscriptions. La page d’administration est à /admin, avec le jeton administrateur (copiez-le ci-dessus, ou retrouvez-le dans les variables de l’application).',
	'vaultwarden.domain': 'Domaine',
	'vaultwarden.admin_token': 'Jeton administrateur',
	'vaultwarden.signups': 'Autoriser les inscriptions',
	'vaultwarden.signups.help': 'Laissez activé pour créer votre premier compte, puis désactivez-le.',
	'credential.admin_page': 'Page d’administration',
	'credential.admin_token': 'Jeton d’administration',
	'gotify.description':
		'Envoyez des notifications push depuis vos scripts et applications vers votre téléphone ou navigateur.',
	'gotify.after':
		'Connectez-vous avec l’administrateur choisi. Gotify ne le lit qu’au premier démarrage ; modifiez-le ensuite dans Gotify.',
	'gotify.username': 'Nom de l’administrateur',
	'gotify.username.help': 'Sert à se connecter à Gotify.',
	'gotify.password': 'Mot de passe administrateur',
	'gotify.password.help': 'Au moins 8 caractères. Sans lui, Gotify utiliserait admin / admin.',
	'credential.username': 'Nom d’utilisateur',
	'credential.password': 'Mot de passe',
	'postgresql.description':
		'La base de données relationnelle de votre backend, avec un mot de passe généré.',
	'postgresql.after':
		'Branchez votre backend sur la chaîne de connexion ci-dessus. La base et l’utilisateur s’appellent tous deux app.',
	'postgresql.password': 'Mot de passe de la base',
	'credential.database': 'Base de données',
	'valkey.description':
		'Un stockage compatible Redis pour les caches, sessions et files, enregistré sur disque.',
	'valkey.after':
		'Utilisez la chaîne de connexion ci-dessus avec n’importe quel client Redis. Chaque commande demande le mot de passe.',
	'valkey.password': 'Mot de passe',
	'mailpit.description':
		'Récupère les e-mails envoyés par vos apps et les affiche dans une boîte web. Rien n’est délivré.',
	'mailpit.after':
		'Indiquez à votre app le serveur SMTP ci-dessus, avec n’importe quel identifiant. Ouvrez l’app pour lire ce qu’elle a envoyé : connectez-vous en admin avec le mot de passe.',
	'mailpit.password': 'Mot de passe de la boîte',
	'meilisearch.description':
		'Une recherche instantanée et tolérante aux fautes pour les données de votre app.',
	'meilisearch.after':
		'Envoyez les documents avec la clé maître, puis créez des clés de recherche seule pour votre frontend. Ouvrez l’app pour essayer des recherches.',
	'meilisearch.key': 'Clé maître',
	'credential.master_key': 'Clé maître',
	'rustfs.description':
		'Un stockage compatible S3 pour les fichiers de votre app, avec une console web.',
	'rustfs.after':
		'Branchez n’importe quel SDK S3 (en path-style) sur l’adresse ci-dessus, avec les clés d’accès et secrète. Ouvrez l’app pour la console : elle se connecte avec les mêmes clés.',
	'rustfs.access_key': 'Clé d’accès',
	'rustfs.secret_key': 'Clé secrète',
	'credential.access_key': 'Clé d’accès',
	'credential.secret_key': 'Clé secrète',
	'mariadb.description': 'La base de données compatible MySQL, avec des mots de passe générés.',
	'mariadb.after':
		'Branchez votre backend sur la chaîne de connexion ci-dessus : la base et l’utilisateur s’appellent tous deux app. Le mot de passe root sert seulement à l’administration.',
	'mariadb.password': 'Mot de passe de la base',
	'mariadb.root_password': 'Mot de passe root',
	'credential.root_password': 'Mot de passe root',
	'pgadmin.description':
		'Une interface web pour parcourir, interroger et gérer vos bases PostgreSQL.',
	'pgadmin.after':
		'Ouvrez l’app et connectez-vous avec votre e-mail et le mot de passe. Ajoutez un serveur avec l’adresse de votre app PostgreSQL, comme postgres.db, port 5432, utilisateur app.',
	'pgadmin.email': 'Votre e-mail',
	'pgadmin.email.help': 'Vous vous connectez à pgAdmin avec.',
	'pgadmin.password': 'Mot de passe de connexion',
	'credential.email': 'E-mail',
	'rabbitmq.description':
		'Un courtier de messages pour les files et les tâches de fond, avec une console de gestion.',
	'rabbitmq.after':
		'Branchez vos workers avec la chaîne AMQP ci-dessus. Ouvrez l’app pour la console : connectez-vous en app avec le mot de passe.',
	'rabbitmq.password': 'Mot de passe',
	'nats.description':
		'Une messagerie rapide entre services : publication, abonnement et requêtes, avec des flux JetStream enregistrés sur disque.',
	'nats.after':
		'Connectez n’importe quel client NATS avec l’URL ci-dessus : le jeton qu’elle contient est obligatoire.',
	'nats.token': 'Jeton',
	'credential.token': 'Jeton',
	'keycloak.description':
		'La connexion pour vos apps : utilisateurs, OpenID Connect et OAuth 2.0, en mode développement.',
	'keycloak.after':
		'Ouvrez l’app et connectez-vous en admin avec le mot de passe. Créez un realm et un client pour votre app ; l’adresse ci-dessus permet à votre backend de vérifier les jetons.',
	'keycloak.hostname': 'Adresse publique (émetteur des jetons)',
	'keycloak.password': 'Mot de passe admin',
	'openobserve.description':
		'Journaux, métriques et traces de vos apps via OpenTelemetry, avec recherche et tableaux de bord.',
	'openobserve.after':
		'Pointez l’exportateur OpenTelemetry de votre app (OTLP en HTTP) vers l’adresse ci-dessus, avec votre e-mail et le mot de passe. Ouvrez l’app pour chercher et visualiser ce qu’elle a envoyé.',
	'openobserve.email': 'Votre e-mail',
	'openobserve.email.help':
		'Vous vous connectez à OpenObserve avec, et vos apps envoient leurs données avec.',
	'openobserve.password': 'Mot de passe',
	'directus.description':
		'Un backend pour votre frontend : modèles de données, API REST et GraphQL, fichiers et utilisateurs, avec une app d’administration.',
	'directus.after':
		'Ouvrez l’app et connectez-vous avec votre e-mail et le mot de passe. Modélisez vos données, puis appelez son API REST ou GraphQL depuis votre frontend.',
	'directus.public_url': 'Adresse publique',
	'directus.email': 'Votre e-mail',
	'directus.email.help': 'Vous vous connectez à Directus avec.',
	'directus.password': 'Mot de passe admin',
	'directus.secret': 'Secret des jetons',
	'centrifugo.description':
		'La messagerie temps réel en WebSocket pour vos frontends : canaux, présence et historique, publiés depuis votre backend.',
	'centrifugo.after':
		'Votre backend publie via l’API ci-dessus avec la clé d’API, et signe les jetons de connexion avec la clé de signature. Votre frontend se connecte à l’adresse WebSocket. La page d’administration demande le mot de passe.',
	'centrifugo.origins': 'Origines autorisées',
	'centrifugo.origins.help':
		'Là où tourne votre frontend, comme https://app.example.com ; plusieurs séparées par des espaces.',
	'centrifugo.admin_password': 'Mot de passe admin',
	'centrifugo.admin_secret': 'Secret de session admin',
	'centrifugo.hmac': 'Clé de signature des jetons',
	'centrifugo.api_key': 'Clé d’API',
	'credential.api_key': 'Clé d’API',
	'credential.token_key': 'Clé de signature des jetons',
	'credential.websocket': 'Adresse WebSocket',
	'mosquitto.description':
		'Un broker MQTT pour les objets connectés et les apps temps réel, en TCP et en WebSocket pour les navigateurs.',
	'mosquitto.after':
		'Connectez-vous à l’adresse MQTT ci-dessus en app avec le mot de passe. Les navigateurs utilisent l’adresse WebSocket. Les clients anonymes sont refusés.',
	'mosquitto.password': 'Mot de passe',
	'phpmyadmin.description': 'Une interface web pour vos bases MariaDB et MySQL.',
	'phpmyadmin.after':
		'Ouvrez-le et connectez-vous avec l’utilisateur d’une base : le serveur est son adresse, comme mariadb.db, avec l’utilisateur et le mot de passe de la section Connexion et accès de cette base.'
};
