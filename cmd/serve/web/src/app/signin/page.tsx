'use client';

import { useEffect, useState, useSyncExternalStore, type SubmitEvent } from 'react';
import { Logo } from '@/components/brand/logo';
import { GridFrame } from '@/components/layout/grid-frame';
import { Button } from '@/components/ui/button';
import { Notice, WaitNotice } from '@/components/ui/notice';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { DOCS } from '@/lib/links';
import { redirectTarget } from '@/lib/redirect-target';
import { signIn, type SignInProblems } from '@/lib/sign-in';
import { useTexts } from '@/lib/texts';
import { useWait } from '@/lib/use-wait';

/** Errors only push the form down: the first row's height doesn't depend on what follows. */
const STEADY_ROWS = 'grid-rows-[minmax(min-content,calc(50svh-8.7rem))_auto_1fr]';

const neverChanges = () => () => {};

/** Did another device, or a new password, end the session of this one? See lib/api.ts. */
const useWasSignedOut = () =>
	useSyncExternalStore(
		neverChanges,
		() => new URLSearchParams(window.location.search).has('ended'),
		() => false
	);

export default function SignInPage() {
	const { signIn: text, signedOut } = useTexts();
	const wasSignedOut = useWasSignedOut();
	const [hasTried, setHasTried] = useState(false);
	const [wait, startWait] = useWait();
	const [isBusy, setIsBusy] = useState(false);
	const [problems, setProblems] = useState<SignInProblems>({});

	useEffect(() => {
		// The Back button can restore this page as it was left: busy.
		const reset = (event: PageTransitionEvent) => {
			if (event.persisted) setIsBusy(false);
		};
		window.addEventListener('pageshow', reset);
		return () => window.removeEventListener('pageshow', reset);
	}, []);

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (isBusy || wait) return;
		const form = event.currentTarget;
		const values = new FormData(form);
		setIsBusy(true);
		setHasTried(true);
		setProblems({});

		const found = await signIn(String(values.get('email')), String(values.get('password')));
		if (!found) {
			// Stays busy until the next page is here.
			window.location.assign(redirectTarget(window.location));
			return;
		}
		if (found.wait) startWait(found.wait);
		setProblems(found);
		setIsBusy(false);
		const wrong = found.email ? 'email' : found.password ? 'password' : null;
		if (wrong) form.querySelector<HTMLInputElement>(`#${wrong}`)?.focus();
	};

	const clearEdited = (event: { target: EventTarget }) => {
		const { id } = event.target as HTMLInputElement;
		setProblems((current) => (current.form ? {} : { ...current, [id]: undefined }));
	};

	const areRejected = problems.form === 'credentials';
	return (
		<main>
			<title>{`checkship - ${text.title}`}</title>
			<GridFrame
				className={`min-h-svh ${STEADY_ROWS}`}
				above={
					<>
						<Logo size={52} />
						<h1 className="mt-6 text-2xl font-semibold tracking-tight">{text.heading}</h1>
						<p className="mt-1.5 text-muted">{text.description}</p>
					</>
				}
				below={
					<p className="text-muted">
						{text.firstAccount} <code className="font-mono text-sm">ADMIN_EMAIL</code> {text.and}{' '}
						<code className="font-mono text-sm">ADMIN_PASSWORD</code>.{' '}
						<a
							href={`${DOCS}/guide/installation.html`}
							target="_blank"
							rel="noopener"
							className="underline underline-offset-4 transition-colors hover:text-foreground"
						>
							{text.install}
						</a>
					</p>
				}
			>
				{/* post: before the page is ready, a plain submit must not put the password in the address. */}
				<form
					method="post"
					noValidate
					onSubmit={submit}
					onInput={clearEdited}
					className="space-y-5"
				>
					{wasSignedOut && !hasTried && <Notice kind="warning">{signedOut.ended}</Notice>}
					{wait > 0 && <WaitNotice seconds={wait} />}
					{problems.form && <Notice>{text.problems[problems.form]}</Notice>}
					<TextField
						id="email"
						name="email"
						type="email"
						label={text.email}
						autoComplete="username"
						autoFocus
						readOnly={isBusy}
						isInvalid={areRejected}
						problem={problems.email && text.problems[problems.email]}
					/>
					<PasswordField
						id="password"
						name="password"
						label={text.password}
						autoComplete="current-password"
						readOnly={isBusy}
						isInvalid={areRejected}
						problem={problems.password && text.problems[problems.password]}
					/>
					<Button
						type="submit"
						variant="primary"
						className="w-full"
						isLoading={isBusy}
						loadingLabel={text.submitting}
					>
						{text.submit}
					</Button>
				</form>
			</GridFrame>
		</main>
	);
}
