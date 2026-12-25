'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState, type SubmitEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Notice, WaitNotice } from '@/components/ui/notice';
import { Saved } from '@/components/ui/saved';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { api, ApiError } from '@/lib/api';
import type { Profile } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { useWait } from '@/lib/use-wait';

type Problems = { form?: string; email?: string; current?: string };

export function Email({ email }: { email: string }) {
	const { email: text, password, actions } = useTexts();
	const client = useQueryClient();
	const [draft, setDraft] = useState(email);
	const [current, setCurrent] = useState('');
	const [problems, setProblems] = useState<Problems>({});
	const [status, setStatus] = useState<'idle' | 'busy' | 'saved'>('idle');
	const [wait, startWait] = useWait();
	const isBusy = status === 'busy';
	const wanted = draft.trim();

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (isBusy || wait) return;
		const form = event.currentTarget;
		const show = (found: Problems) => {
			setProblems(found);
			setStatus('idle');
			const wrong = found.email ? 'new-email' : found.current ? 'email-password' : null;
			if (wrong) form.querySelector<HTMLElement>(`#${wrong}`)?.focus();
		};

		if (wanted === email) return show({ email: text.problems.same });
		if (!current) return show({ current: password.problems.noCurrent });

		setProblems({});
		setStatus('busy');
		try {
			const profile = await api<Profile>('PATCH', '/profile', {
				email: wanted,
				current_password: current
			});
			client.setQueryData(['profile'], profile);
			setDraft(profile.email);
			setCurrent('');
			setStatus('saved');
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			if (error.wait) {
				startWait(error.wait);
				return show({});
			}
			const { email: emailError, current_password: currentError } = error.fields;
			if (!emailError && !currentError) {
				return show({ form: error.code === 'offline' ? actions.offline : actions.failed });
			}
			const { taken, invalid } = text.problems;
			show({
				email: emailError && (emailError === 'email_already_taken' ? taken : invalid),
				current: currentError && password.problems.wrongCurrent
			});
		}
	};

	return (
		<form noValidate onSubmit={submit} className="space-y-5">
			{wait > 0 && <WaitNotice seconds={wait} />}
			{problems.form && <Notice>{problems.form}</Notice>}
			<TextField
				id="new-email"
				type="email"
				label={text.label}
				autoComplete="username"
				value={draft}
				readOnly={isBusy}
				problem={problems.email}
				onChange={(event) => {
					setDraft(event.target.value);
					setProblems({ ...problems, email: undefined });
					setStatus('idle');
				}}
			/>
			{wanted !== email && (
				<PasswordField
					id="email-password"
					label={text.current}
					autoComplete="current-password"
					value={current}
					readOnly={isBusy}
					problem={problems.current}
					hint={text.why}
					onChange={(event) => {
						setCurrent(event.target.value);
						setProblems({ ...problems, current: undefined });
					}}
				/>
			)}
			<div className="flex flex-wrap items-center gap-x-4 gap-y-3">
				<Button type="submit" isLoading={isBusy} loadingLabel={text.submitting}>
					{text.submit}
				</Button>
				{status === 'saved' && <Saved>{text.saved}</Saved>}
			</div>
		</form>
	);
}
