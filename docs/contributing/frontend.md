# Frontend

The frontend of **checkship** is moving from [SvelteKit](https://svelte.dev/docs/kit) to [Next.js](https://nextjs.org), page by page.

- `cmd/serve/web`: the Next.js pages, exported as static files. Sign-in and Settings are here.
- `cmd/serve/front`: the SvelteKit pages that have not moved yet.

Both are embedded inside the final executable at build time. There is no Node server.

## Useful commands

These commands must be executed from the root folder.

- `make serve-back`: Serve the API, and the pages from the last `make build-front`
- `make serve-web`: Serve the Next.js dev server on port 3000. Pages that are not in `cmd/serve/web` come from `serve-back`
- `make serve-front`: Serve the SvelteKit dev server. It also needs `serve-back`
- `make test`: Run all test suites (front & back), if you only wish to launch the frontend ones, just run `npm test` in `cmd/serve/web` and in `cmd/serve/front`
