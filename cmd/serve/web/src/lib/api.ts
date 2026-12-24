/** What the API answered. The code is `offline` when nothing did, `failed` when it can't say why. */
export class ApiError extends Error {
	constructor(
		readonly code: string,
		/** What is wrong with each field, by name. */
		readonly fields: Record<string, string> = {},
		/** Seconds before trying again, after too many wrong passwords. */
		readonly wait = 0
	) {
		super(code);
	}
}

type ErrorBody = { code?: string; detail?: Record<string, { code: string }> };

let wasSignedIn = false;

/** Calls the API of the Go server. Opens the sign-in page when this device isn't signed in. */
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
	let response: Response;
	try {
		response = await fetch(`/api/v1${path}`, {
			method,
			headers: body ? { 'Content-Type': 'application/json' } : undefined,
			body: body ? JSON.stringify(body) : undefined
		});
	} catch {
		throw new ApiError('offline');
	}

	if (response.status === 401) return leaveToSignIn();
	if (response.status === 204) return undefined as T;

	const data = await response.json().catch(() => null);
	// The API always answers in JSON. Anything else comes from a proxy in front of a stopped server.
	if (!data) throw new ApiError('offline');
	if (response.ok) {
		wasSignedIn = true;
		return data;
	}

	const { code = 'failed', detail } = data as ErrorBody;
	throw new ApiError(
		response.status >= 500 ? 'failed' : code,
		Object.fromEntries(Object.entries(detail ?? {}).map(([field, error]) => [field, error.code])),
		Number(response.headers.get('Retry-After'))
	);
}

function leaveToSignIn(): Promise<never> {
	const { pathname, search, hash } = window.location;
	const query = new URLSearchParams({ redirectTo: pathname + search + hash });
	// Signed in a moment ago: another device, or a new password, ended this session. Say so.
	if (wasSignedIn) query.set('ended', '1');
	// A full page load, so nothing of this account stays in memory.
	// eslint-disable-next-line @next/next/no-location-assign-relative-destination
	window.location.assign(`/signin/?${query}`);
	// Never settles: nothing here should run, or show, while the browser is leaving.
	return new Promise(() => {});
}
