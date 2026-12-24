'use client';

import { useId, useState } from 'react';
import { ApiError } from '@/lib/api';
import { useTexts } from '@/lib/texts';
import { Button } from './button';
import { Notice } from './notice';

type QuestionProps = {
	/** What happens, and for whom. */
	text: string;
	confirm: string;
	confirming: string;
	/** Does it, and shows what changed. */
	onConfirm: () => Promise<void>;
	onCancel: () => void;
};

/** Asks before something that can't be undone, in the place where it was asked for. */
export function Question({ text, confirm, confirming, onConfirm, onCancel }: QuestionProps) {
	const { actions } = useTexts();
	const id = useId();
	const [isBusy, setIsBusy] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);

	const cancel = () => {
		if (!isBusy) onCancel();
	};

	const run = async () => {
		setIsBusy(true);
		setProblem(null);
		try {
			await onConfirm();
		} catch (error) {
			const isOffline = error instanceof ApiError && error.code === 'offline';
			setProblem(isOffline ? actions.offline : actions.failed);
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
			{problem && <Notice>{problem}</Notice>}
			<div className="flex flex-wrap gap-3">
				<Button
					variant="danger"
					size="compact"
					isLoading={isBusy}
					loadingLabel={confirming}
					onClick={run}
				>
					{confirm}
				</Button>
				{/* The safe answer has the focus. */}
				<Button size="compact" autoFocus onClick={cancel}>
					{actions.cancel}
				</Button>
			</div>
		</div>
	);
}
