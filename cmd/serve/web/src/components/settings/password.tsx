'use client';

import { CheckCircleIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/ui/code-block';
import { Notice, WaitNotice } from '@/components/ui/notice';
import { Saved } from '@/components/ui/saved';
import { PasswordField } from '@/components/ui/text-field';
import { api, ApiError } from '@/lib/api';
import {
	PASSWORD_MIN,
	passwordLength,
	passwordProblem,
	type PasswordProblem
} from '@/lib/password';
import { useTexts } from '@/lib/texts';
import { useWait } from '@/lib/use-wait';
import { Block } from './block';

const RESET_COMMAND =
	'docker compose exec web ./checkship -c /checkship/data/conf.yml reset-password';

/** The codes of the API. The same checks run here first, so they are rare. */
const CODES: Record<string, PasswordProblem> = {
	password_too_short: 'short',
	password_too_long: 'long',
	password_not_allowed: 'email'
};

type Problems = { form?: string; current?: string; next?: string };

export function Password({ email }: { email: string }) {
	const { password: text, actions } = useTexts();
	const client = useQueryClient();
	const [current, setCurrent] = useState('');
	const [next, setNext] = useState('');
	const [problems, setProblems] = useState<Problems>({});
	const [status, setStatus] = useState<'idle' | 'busy' | 'saved'>('idle');
	const [wait, startWait] = useWait();
	const isBusy = status === 'busy';
	const length = passwordLength(next);

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (isBusy || wait) return;
		const form = event.currentTarget;
		const show = (found: Problems) => {
			setProblems(found);
			setStatus('idle');
			const wrong = found.current ? 'current-password' : found.next ? 'next-password' : null;
			if (wrong) form.querySelector<HTMLElement>(`#${wrong}`)?.focus();
		};

		if (!current) return show({ current: text.problems.noCurrent });
		const problem = passwordProblem(next, { current, email });
		if (problem) return show({ next: text.problems[problem] });

		setProblems({});
		setStatus('busy');
		try {
			await api('PATCH', '/profile', { password: next, current_password: current });
			setCurrent('');
			setNext('');
			setStatus('saved');
			await client.invalidateQueries({ queryKey: ['devices'] });
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			if (error.wait) {
				startWait(error.wait);
				return show({});
			}
			const { current_password: currentError, password: nextError } = error.fields;
			if (!currentError && !nextError) {
				return show({ form: error.code === 'offline' ? actions.offline : actions.failed });
			}
			show({
				current: currentError && text.problems.wrongCurrent,
				next: nextError && text.problems[CODES[nextError] ?? 'short']
			});
		}
	};

	return (
		<>
			<form noValidate onSubmit={submit} className="space-y-5">
				{/* Tells password managers which account this is. */}
				<input type="email" autoComplete="username" value={email} readOnly hidden />
				{wait > 0 && <WaitNotice seconds={wait} />}
				{problems.form && <Notice>{problems.form}</Notice>}
				<PasswordField
					id="current-password"
					label={text.current}
					autoComplete="current-password"
					value={current}
					readOnly={isBusy}
					problem={problems.current}
					onChange={(event) => {
						setCurrent(event.target.value);
						setProblems({ ...problems, current: undefined });
						setStatus('idle');
					}}
				/>
				<PasswordField
					id="next-password"
					label={text.next}
					autoComplete="new-password"
					value={next}
					readOnly={isBusy}
					problem={problems.next}
					hint={
						<>
							<span>{text.advice}</span>
							<span className="flex items-center gap-1.5 tabular-nums">
								{length >= PASSWORD_MIN ? (
									<>
										<CheckCircleIcon size={16} aria-hidden="true" className="text-success" />
										{text.longEnough}
									</>
								) : (
									text.length(length, PASSWORD_MIN)
								)}
							</span>
						</>
					}
					onChange={(event) => {
						setNext(event.target.value);
						setProblems({ ...problems, next: undefined });
						setStatus('idle');
					}}
				/>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-3">
					<Button type="submit" isLoading={isBusy} loadingLabel={text.submitting}>
						{text.submit}
					</Button>
					{status === 'saved' && <Saved>{text.saved}</Saved>}
				</div>
				{status === 'saved' && (
					<p className="text-muted">
						{text.keyStillWorks}{' '}
						<a href="#api-key" className="underline underline-offset-4 hover:text-foreground">
							{text.newKey}
						</a>{' '}
						{text.ifKnown}
					</p>
				)}
			</form>
			<Block title={text.forgot.title} description={text.forgot.description}>
				<CodeBlock
					label={text.forgot.command}
					copyLabel={text.forgot.copy}
					code={RESET_COMMAND}
					isWrapped
				/>
			</Block>
		</>
	);
}
