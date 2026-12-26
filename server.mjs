import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const VERSION = 1;

export const answer = (env = process.env) => ({
	app: 'ci-demo',
	version: VERSION,
	environment: env.DEMO_ENV ?? 'none'
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
	createServer((_, response) => {
		response.setHeader('Content-Type', 'application/json');
		response.end(JSON.stringify(answer()));
	}).listen(3000);
