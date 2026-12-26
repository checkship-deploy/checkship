'use client';

import { useState, type SubmitEvent } from 'react';
import { flushSync } from 'react-dom';
import { ApiError } from './api';
import { useTexts } from './texts';

/** What is wrong with each field, and with the whole form. */
export type Problems<Field extends string> = Partial<Record<Field | 'form', string>>;

type Submit<Field extends string> = {
	/** What can be seen without asking the server. */
	check: () => Problems<Field>;
	send: () => Promise<unknown>;
	/** What the server refused. Empty when it isn't about a field. */
	explain: (error: ApiError) => Problems<Field>;
};

/** Sends a form once, and puts the focus on the first field that has to change. */
export function useSubmit<Field extends string>({ check, send, explain }: Submit<Field>) {
	const { actions } = useTexts();
	const [problems, setProblems] = useState<Problems<Field>>({});
	const [isBusy, setIsBusy] = useState(false);

	/** Puts the focus on the first of them: it can be far from the button. */
	const showProblems = (form: HTMLFormElement, found: Problems<Field>) => {
		flushSync(() => setProblems(found));
		form.querySelector<HTMLElement>('[aria-invalid=true]')?.focus();
	};

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault();
		if (isBusy) return;
		const form = event.currentTarget;
		const show = (found: Problems<Field>) => {
			setIsBusy(false);
			showProblems(form, found);
		};

		const found = check();
		if (Object.keys(found).length > 0) return show(found);
		setProblems({});
		setIsBusy(true);
		try {
			await send();
			setIsBusy(false);
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			const refused = explain(error);
			if (Object.keys(refused).length > 0) return show(refused);
			const form = error.code === 'offline' ? actions.offline : actions.failed;
			show({ form } as Problems<Field>);
		}
	};

	/** While someone changes a field, its problem is gone. */
	const forget = (...fields: Field[]) => {
		if (!fields.some((field) => problems[field])) return;
		const left = { ...problems };
		fields.forEach((field) => delete left[field]);
		setProblems(left);
	};

	return { problems, setProblems, showProblems, isBusy, submit, forget };
}
