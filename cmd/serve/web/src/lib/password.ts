/** The rules of internal/auth/domain/password.go, to say what to change before sending. */
export const PASSWORD_MIN = 15;
const PASSWORD_MAX_BYTES = 72;

export type PasswordProblem = 'empty' | 'short' | 'long' | 'current' | 'email';

/** People count what they see: an accented letter or an emoji is one character. */
export const passwordLength = (password: string) => [...password].length;

export function passwordProblem(
	password: string,
	{ current, email }: { current: string; email: string }
): PasswordProblem | null {
	if (!password) return 'empty';
	if (passwordLength(password) < PASSWORD_MIN) return 'short';
	if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return 'long';
	if (password === current) return 'current';
	if (password.toLowerCase() === email.toLowerCase()) return 'email';
	return null;
}
