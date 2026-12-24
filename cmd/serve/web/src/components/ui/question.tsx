'use client';

import { useId, useState, type ReactNode } from 'react';
import { ApiError } from '@/lib/api';
import { useTexts } from '@/lib/texts';
import { Button } from './button';
import { Notice } from './notice';
import { Rich } from './rich';
import { TextField } from './text-field';

type QuestionProps = {
	/** What happens, and for whom. */
	text: ReactNode;
	/** Has to be typed first, for what takes a lot of work to get back. */
	name?: string;
	confirm: string;
	confirming: string;
	/** The safe answer, where "Cancel" could mean both. */
	keep?: string;
	/** Other words for some answers of the server, by code. */
	refusals?: Record<string, string>;
	/** Does it, and shows what changed. */
	onConfirm: () => Promise<void>;
	onCancel: () => void;
};

/** Asks before something that can't be undone, in the place where it was asked for. */
export function Question({
	text,
	name,
	confirm,
	confirming,
	keep,
	refusals = {},
	onConfirm,
	onCancel
}: QuestionProps) {
	const { actions, common } = useTexts();
	const [typed, setTyped] = useState('');
	const isReady = !name || typed === name;
	const id = useId();
	const [isBusy, setIsBusy] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);

	const cancel = () => {
		if (!isBusy) onCancel();
	};

	const run = async () => {
		if (!isReady) return;
		setIsBusy(true);
		setProblem(null);
		try {
			await onConfirm();
		} catch (error) {
			const code = error instanceof ApiError ? error.code : '';
			setProblem(refusals[code] ?? (code === 'offline' ? actions.offline : actions.failed));
			setIsBusy(false);
		}
	};

	return (
		<div
			role="group"
			aria-labelledby={id}
			onKeyDown={(event) => event.key === 'Escape' && cancel()}
			className="grid gap-4"
		>
			<p id={id} className="max-w-[65ch]">
				{text}
			</p>
			{name && (
				<TextField
					id={`${id}-name`}
					label={<Rich>{common.typeName(name)}</Rich>}
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					autoFocus
					value={typed}
					readOnly={isBusy}
					onChange={(event) => setTyped(event.target.value)}
					onKeyDown={(event) => event.key === 'Enter' && run()}
				/>
			)}
			{problem && <Notice>{problem}</Notice>}
			<div className="flex flex-wrap gap-3">
				<Button
					variant="danger"
					size="compact"
					isLoading={isBusy}
					isDisabled={!isReady}
					loadingLabel={confirming}
					onClick={run}
				>
					{confirm}
				</Button>
				{/* The safe answer has the focus. */}
				<Button size="compact" autoFocus={!name} onClick={cancel}>
					{keep ?? actions.cancel}
				</Button>
			</div>
		</div>
	);
}
