import type { ReactNode, SubmitEvent } from 'react';
import { NotSaved } from '@/components/apps/not-saved';
import { useCurrentApp } from '@/components/apps/current-app';
import { EdgeMark } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { useTexts } from '@/lib/texts';

type SaveBarProps = {
	save: string;
	/** Something else on the page matters more. */
	isQuiet?: boolean;
	isBusy: boolean;
	isDisabled?: boolean;
	problem?: string;
	/** What saving does. */
	note?: ReactNode;
	/** Asked first, in place of the buttons. */
	question?: ReactNode;
	/** Without it the bar is a part of the form around it. */
	onSubmit?: (event: SubmitEvent<HTMLFormElement>) => void;
};

/** At the end of a page of settings. */
export function SaveBar(props: SaveBarProps) {
	const { save, isQuiet, isBusy, isDisabled, problem, note, question, onSubmit } = props;
	const { common, actions } = useTexts();
	const { app } = useCurrentApp();
	const bar = (
		<div className="relative grid gap-4 border-b border-line px-(--gutter) py-(--header-space)">
			<NotSaved>{problem}</NotSaved>
			{question || (
				<div className="flex flex-wrap items-center gap-3">
					<Button
						type="submit"
						variant={isQuiet ? 'secondary' : 'primary'}
						isLoading={isBusy}
						isDisabled={isDisabled}
						loadingLabel={common.saving}
					>
						{save}
					</Button>
					<ButtonLink href={`/apps/${app.id}/edit/`}>{actions.cancel}</ButtonLink>
				</div>
			)}
			{note && !question && <p className="max-w-[75ch] text-sm text-muted">{note}</p>}
			<EdgeMark />
		</div>
	);
	return onSubmit ? <form onSubmit={onSubmit}>{bar}</form> : bar;
}
