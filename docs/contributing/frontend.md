# Frontend

The frontend of **checkship** is made with [Next.js](https://nextjs.org). It is in `cmd/serve/web` and is exported as static files, which are embedded inside the final executable at build time. There is no Node server.

## Useful commands

These commands must be executed from the root folder.

- `make serve-back`: Serve the API, and the pages from the last `make build-front`
- `make serve-web`: Serve the Next.js dev server on port 3000. The API comes from `serve-back`
- `make test`: Run all test suites (front & back), if you only wish to launch the frontend ones, just run `npm test` in `cmd/serve/web`
