'use client';

import { CheckCircleIcon, PlusIcon, RocketLaunchIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { NewAppMenu } from '@/components/apps/new-app-menu';
import { EmptyState } from '@/components/states/empty-state';
import { ButtonLink } from '@/components/ui/button-link';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { LinkOut } from '@/components/ui/link-out';
import { Rich } from '@/components/ui/rich';
import { cn } from '@/lib/cn';
import { DOCS } from '@/lib/links';
import type { App, Target } from '@/lib/queries';
import { targetState } from '@/lib/targets';
import { useTexts } from '@/lib/texts';

/** Nothing was deployed yet: three steps, and one next thing to do. They tick by themselves. */
export function FirstRun({ apps, targets }: { apps: App[]; targets: Target[] }) {
	const { overview, apps: words } = useTexts();
	const text = overview.first;
	const ready = targets.find((target) => targetState(target) === 'ready');
	const target = ready ?? targets[0];
	const state = target && targetState(target);
	const app = apps.find(({ cleanup_requested_at }) => !cleanup_requested_at);
	const at = app ? 3 : ready ? 2 : 1;

	const [title, note] = !target
		? [text.add, text.addNote]
		: state === 'ready'
			? [text.ready(target.name), text.readyNote]
			: state === 'failed'
				? [text.broken(target.name), text.brokenNote]
				: [text.settingUp(target.name), text.settingUpNote];

	return (
		<EmptyState
			scene={at === 1 ? 'server' : at === 2 ? 'first' : 'deploy'}
			title={text.title}
			description={text.reason}
			action={
				<>
					<ol className="mb-3">
						<Step
							number={1}
							at={at}
							isDone={Boolean(ready)}
							isBusy={state === 'configuring'}
							title={title}
							note={note}
						>
							{!target ? (
								<ButtonLink
									variant="primary"
									href="/targets/new/"
									icon={<PlusIcon size={16} aria-hidden="true" />}
								>
									{text.newTarget}
								</ButtonLink>
							) : (
								state === 'failed' && (
									<ButtonLink variant="primary" href={`/targets/${target.id}/`}>
										{overview.attention.seeWhy}
									</ButtonLink>
								)
							)}
						</Step>
						<Step
							number={2}
							at={at}
							isDone={Boolean(app)}
							title={app ? text.created(app.name) : text.create}
							note={app ? text.createdNote : text.createNote}
						>
							<NewAppMenu />
						</Step>
						<Step number={3} at={at} title={text.deploy} note={text.deployNote}>
							{app && (
								<ButtonLink
									variant="primary"
									href={`/apps/${app.id}/deployments/new/`}
									icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
									className="max-w-full"
								>
									<span className="truncate">{text.deployIt(app.name)}</span>
								</ButtonLink>
							)}
						</Step>
					</ol>
					<LinkOut href={`${DOCS}/guide/quickstart.html`}>{words.quickstart}</LinkOut>
				</>
			}
		/>
	);
}

type StepProps = {
	number: number;
	/** The one to do now. */
	at: number;
	isDone?: boolean;
	isBusy?: boolean;
	title: string;
	note: string;
	children: ReactNode;
};

function Step({ number, at, isDone = false, isBusy = false, title, note, children }: StepProps) {
	const isNow = number === at;
	const isLater = !isDone && !isNow;
	return (
		<li
			aria-current={isNow ? 'step' : undefined}
			className={cn(
				'relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3.5 pb-6',
				'not-last:before:absolute not-last:before:top-8 not-last:before:bottom-0 not-last:before:left-4 not-last:before:border-l not-last:before:border-line'
			)}
		>
			<span
				className={cn(
					'grid size-8 place-items-center rounded-md border border-line text-sm tabular-nums',
					isNow && 'border-foreground font-semibold',
					isLater && 'text-muted'
				)}
			>
				{isDone ? (
					<CheckCircleIcon size={18} aria-hidden="true" className="text-success" />
				) : isBusy ? (
					<span aria-busy="true">
						<DotMatrixLoader />
					</span>
				) : (
					number
				)}
			</span>
			<div className="min-w-0 pt-1.5">
				<p
					role={isNow ? 'status' : undefined}
					className={cn('font-medium', isLater && 'text-muted')}
				>
					<Rich>{title}</Rich>
				</p>
				<p className="text-sm text-muted">{note}</p>
				{isNow && children && <div className="mt-3.5">{children}</div>}
			</div>
		</li>
	);
}
