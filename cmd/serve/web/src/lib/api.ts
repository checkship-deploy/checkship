/** What the API answered. The code is `offline` when nothing did, `failed` when it can't say why. */
export class ApiError extends Error {
	constructor(
		readonly code: string,
		/** What is wrong with each field, by name. */
		readonly fields: Record<string, string> = {},
		/** Seconds before trying again, after too many wrong passwords. */
		readonly wait = 0,
		/** Everything the server said about it, as sent. */
		readonly detail: Record<string, unknown> = {}
	) {
		super(code);
	}
}

type ErrorBody = { code?: string; detail?: Record<string, unknown> };

let wasSignedIn = false;

/** Calls the API of the Go server. Opens the sign-in page when this device isn't signed in. */
export async function api<T = void>(method: string, path: string, body?: unknown): Promise<T> {
	const response = await request(method, path, body);
	const text = await response.text().catch(() => '');
	// Accepted, with nothing to say.
	if (response.ok && !text) return undefined as T;

	const data = parse(text);
	// The API always answers in JSON. Anything else comes from a proxy in front of a stopped server.
	if (data === null) {
		// A proxy has its own limit for what can be sent.
		throw new ApiError(response.status === 413 ? 'max_file_size_exceeded' : 'offline');
	}
	if (response.ok) return data as T;

	const { code = 'failed', detail } = data as ErrorBody;
	throw new ApiError(
		response.status >= 500 ? 'failed' : code,
		Object.fromEntries(
			Object.entries(detail ?? {}).flatMap(([field, error]) => {
				const reason = (error as { code?: unknown } | null)?.code;
				return typeof reason === 'string' ? [[field, reason]] : [];
			})
		),
		Number(response.headers.get('Retry-After')),
		detail ?? {}
	);
}

/** The log of a deployment is plain text. `lastBytes` asks only for its end. */
export async function apiText(path: string, lastBytes?: number): Promise<string> {
	const response = await request('GET', path, undefined, lastBytes);
	// Nothing was written yet, so it has no end.
	if (lastBytes && response.status === 416) return '';
	if (!response.ok) throw new ApiError(response.status === 404 ? 'not_found' : 'failed');
	return response.text();
}

async function request(
	method: string,
	path: string,
	body?: unknown,
	lastBytes?: number
): Promise<Response> {
	// The browser writes the header of a form with a file itself.
	const isForm = body instanceof FormData;
	const headers: Record<string, string> = {};
	if (body && !isForm) headers['Content-Type'] = 'application/json';
	if (lastBytes) headers.Range = `bytes=-${lastBytes}`;
	let response: Response;
	try {
		response = await fetch(`/api/v1${path}`, {
			method,
			headers,
			body: isForm ? body : body ? JSON.stringify(body) : undefined
		});
	} catch {
		throw new ApiError('offline');
	}
	if (response.status === 401) return leaveToSignIn();
	if (response.ok) wasSignedIn = true;
	return response;
}

function parse(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		return null;
	}
}

export function leaveToSignIn(): Promise<never> {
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
