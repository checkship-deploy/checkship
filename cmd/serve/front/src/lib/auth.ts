import sessions from '#lib/resources/sessions.ts';

const auth = {
	/** Signs this device out, then opens the sign-in page. Rejects when the server didn't answer. */
	async logout(): Promise<void> {
		await sessions.delete();
		// A page of ../web, so this is a full page load.
		window.location.assign('/signin/');
	}
};

export default auth;
