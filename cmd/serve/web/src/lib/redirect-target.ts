/** Where to go after signing in: the page that asked for it, only if it is on this site. */
export function redirectTarget({ search, origin }: { search: string; origin: string }) {
	const wanted = new URLSearchParams(search).get('redirectTo') ?? '/';
	const url = URL.canParse(wanted, origin) ? new URL(wanted, origin) : null;
	// The full address, not its path: a path such as //example.com would leave the site.
	return url?.origin === origin ? url.href : `${origin}/`;
}
