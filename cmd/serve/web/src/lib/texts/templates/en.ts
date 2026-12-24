export const en = {
	'uptime_kuma.description':
		'Watches your websites, APIs and services and alerts you when they go down.',
	'uptime_kuma.after':
		'Open it and create your admin account: Uptime Kuma asks for it on the first visit.',
	'memos.description': 'A lightweight place for notes and short posts, stored in SQLite.',
	'memos.after': 'Open it and sign up. The first account you create runs the instance.',
	'memos.instance_url': 'Instance URL',
	'gitea.description': 'Self-hosted Git with pull requests, issues and packages.',
	'gitea.after':
		'Open it to run the installer and create the admin account. Cloning works over HTTPS; SSH is off.',
	'gitea.root_url': 'Root URL',
	'vaultwarden.description': 'A light server for Bitwarden apps: passwords, notes and passkeys.',
	'vaultwarden.after':
		'Create your account in the web vault, then turn sign-ups off. The admin page is at /admin, opened with the admin token (copy it above, or find it later in the app’s variables).',
	'vaultwarden.domain': 'Domain',
	'vaultwarden.admin_token': 'Admin token',
	'vaultwarden.signups': 'Allow sign-ups',
	'vaultwarden.signups.help': 'Leave on to create your first account, then turn it off.',
	'credential.admin_page': 'Admin page',
	'credential.admin_token': 'Admin token',
	'gotify.description': 'Send push notifications from scripts and apps to your phone or browser.',
	'gotify.after':
		'Sign in with the admin you set. Gotify only reads it when it first starts; change it later in Gotify itself.',
	'gotify.username': 'Admin username',
	'gotify.username.help': 'Used to sign in to Gotify.',
	'gotify.password': 'Admin password',
	'gotify.password.help': 'At least 8 characters. Without it Gotify would use admin / admin.',
	'credential.username': 'User name',
	'credential.password': 'Password',
	'postgresql.description': 'The relational database for your backend, with a generated password.',
	'postgresql.after':
		'Point your backend at the connection string above. The database and user are both app.',
	'postgresql.password': 'Database password',
	'credential.database': 'Database',
	'valkey.description': 'A Redis-compatible store for caches, sessions and queues, saved to disk.',
	'valkey.after':
		'Use the connection string above with any Redis client. Every command needs the password.',
	'valkey.password': 'Password',
	'mailpit.description':
		'Catches the email your apps send and shows it in a web inbox. Nothing is delivered.',
	'mailpit.after':
		'Set your app’s SMTP server to the address above, with any username. Open the app to read what it sent: sign in as admin with the password.',
	'mailpit.password': 'Inbox password',
	'meilisearch.description': 'Instant, typo-tolerant search for your app’s data.',
	'meilisearch.after':
		'Send documents with the master key, then make search-only keys for your frontend. Open the app to try searches.',
	'meilisearch.key': 'Master key',
	'credential.master_key': 'Master key',
	'rustfs.description':
		'S3-compatible storage for your app’s uploads and files, with a web console.',
	'rustfs.after':
		'Point any S3 SDK (path-style) at the address above, with the access and secret keys. Open the app for the console: it signs in with the same keys.',
	'rustfs.access_key': 'Access key',
	'rustfs.secret_key': 'Secret key',
	'credential.access_key': 'Access key',
	'credential.secret_key': 'Secret key',
	'mariadb.description': 'The MySQL-compatible database, with generated passwords.',
	'mariadb.after':
		'Point your backend at the connection string above: database and user are both app. The root password is for administration only.',
	'mariadb.password': 'Database password',
	'mariadb.root_password': 'Root password',
	'credential.root_password': 'Root password',
	'pgadmin.description': 'A web interface to browse, query and manage your PostgreSQL databases.',
	'pgadmin.after':
		'Open the app and sign in with your email and the password. Add a server with your PostgreSQL app’s address, such as postgres.db, port 5432, user app.',
	'pgadmin.email': 'Your email',
	'pgadmin.email.help': 'You sign in to pgAdmin with it.',
	'pgadmin.password': 'Sign-in password',
	'credential.email': 'Email',
	'rabbitmq.description':
		'A message broker for queues and background jobs, with a management console.',
	'rabbitmq.after':
		'Connect your workers with the AMQP string above. Open the app for the console: sign in as app with the password.',
	'rabbitmq.password': 'Password',
	'nats.description':
		'Fast messaging between services: publish, subscribe and request, with JetStream streams saved to disk.',
	'nats.after': 'Connect any NATS client with the URL above: the token in it is required.',
	'nats.token': 'Token',
	'credential.token': 'Token',
	'keycloak.description':
		'Sign-in for your apps: users, OpenID Connect and OAuth 2.0, in development mode.',
	'keycloak.after':
		'Open the app and sign in as admin with the password. Create a realm and a client for your app; the address above is how your backend checks tokens.',
	'keycloak.hostname': 'Public address (token issuer)',
	'keycloak.password': 'Admin password',
	'openobserve.description':
		'Logs, metrics and traces from your apps over OpenTelemetry, with search and dashboards.',
	'openobserve.after':
		'Point your app’s OpenTelemetry exporter (OTLP over HTTP) at the address above, signed in with your email and the password. Open the app to search and chart what it sent.',
	'openobserve.email': 'Your email',
	'openobserve.email.help': 'You sign in to OpenObserve with it, and your apps send data with it.',
	'openobserve.password': 'Password',
	'directus.description':
		'A backend for your frontend: data models, REST and GraphQL APIs, files and users, with an admin app.',
	'directus.after':
		'Open the app and sign in with your email and the password. Model your data, then call its REST or GraphQL API from your frontend.',
	'directus.public_url': 'Public address',
	'directus.email': 'Your email',
	'directus.email.help': 'You sign in to Directus with it.',
	'directus.password': 'Admin password',
	'directus.secret': 'Token secret',
	'centrifugo.description':
		'Real-time messaging over WebSockets for your frontends: channels, presence and history, published from your backend.',
	'centrifugo.after':
		'Your backend publishes through the API above with the API key, and signs connection tokens with the token key. Your frontend connects to the WebSocket address. The admin page signs in with the password.',
	'centrifugo.origins': 'Allowed origins',
	'centrifugo.origins.help':
		'Where your frontend runs, such as https://app.example.com; several separated by spaces.',
	'centrifugo.admin_password': 'Admin password',
	'centrifugo.admin_secret': 'Admin session secret',
	'centrifugo.hmac': 'Token signing key',
	'centrifugo.api_key': 'API key',
	'credential.api_key': 'API key',
	'credential.token_key': 'Token signing key',
	'credential.websocket': 'WebSocket address',
	'mosquitto.description':
		'An MQTT broker for devices and real-time apps, over TCP and over WebSockets for browsers.',
	'mosquitto.after':
		'Connect with the MQTT address above as app with the password. Browsers use the WebSocket address. Anonymous clients are refused.',
	'mosquitto.password': 'Password',
	'phpmyadmin.description': 'A web interface for your MariaDB and MySQL databases.',
	'phpmyadmin.after':
		'Open it and sign in with a database’s own user: the server is its address, such as mariadb.db, with the user and password from that database’s Sign-in and connection.'
};
