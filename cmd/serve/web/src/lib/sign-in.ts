import { api, ApiError } from './api';
import type { Texts } from './texts/en';

type ProblemCode = keyof Texts['signIn']['problems'];
export type SignInProblems = {
	/** About the attempt as a whole. */
	form?: ProblemCode;
	email?: ProblemCode;
	password?: ProblemCode;
	/** Seconds before the next try, after too many wrong passwords. */
	wait?: number;
};

/** Opens a session. Returns what to correct, or null when it worked. */
export async function signIn(email: string, password: string): Promise<SignInProblems | null> {
	try {
		await api('POST', '/sessions', { email, password });
		return null;
	} catch (error) {
		if (!(error instanceof ApiError)) throw error;
		if (error.wait) return { wait: error.wait };
		if (error.code === 'offline') return { form: 'offline' };

		const { email: emailError, password: passwordError } = error.fields;
		if (emailError === 'invalid_email_or_password') return { form: 'credentials' };
		if (!emailError && !passwordError) return { form: 'failed' };
		return {
			email: emailError ? 'email' : undefined,
			password: passwordError ? 'password' : undefined
		};
	}
}
