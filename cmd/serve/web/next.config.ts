import type { NextConfig } from 'next';

const isDevelopment = process.env.NODE_ENV === 'development';
const GO_SERVER = 'http://127.0.0.1:8080';

const config: NextConfig = {
	reactCompiler: true,
	trailingSlash: true,
	turbopack: {
		root: import.meta.dirname,
		rules: { '*.css': { loaders: ['@tailwindcss/turbopack'], as: '*.css' } }
	},
	...(isDevelopment
		? {
				// The API, and the pages that are still in ../front, come from the Go server.
				// No redirect to a trailing slash: the addresses of the API don't have one.
				skipTrailingSlashRedirect: true,
				rewrites: async () => ({
					beforeFiles: [],
					afterFiles: [],
					fallback: [{ source: '/:path*', destination: `${GO_SERVER}/:path*` }]
				})
			}
		: // Plain files, which the Go binary embeds and serves. See cmd/serve/server.go.
			{ output: 'export' })
};

export default config;
