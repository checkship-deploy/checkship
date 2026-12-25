'use client';

import { FirstAidIcon, WarningIcon, XCircleIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { deploymentPath } from '@/components/apps/current-app';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { DateTime } from '@/components/ui/date-time';
import { Rich } from '@/components/ui/rich';
import { api, ApiError } from '@/lib/api';
import { failureOf } from '@/lib/deployment-logs';
import { isGoing } from '@/lib/overview';
import { settledKey, useQueueNumbers, useSettled } from '@/lib/overview-queries';
import { deploymentOutcome, type App, type Target } from '@/lib/queries';
import { targetState } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { Block, Busy, Calm, Ghosts, Strip } from './parts';

type AttentionProps = { apps?: App[]; targets?: Target[] };

/** Longer lists stay closed at first. */
const MOST = 5;

/** What is wrong. The filters don't change it. */
export function Attention({ apps, targets }: AttentionProps) {
	const { overview, apps: words } = useTexts();
	const text = overview.attention;
	const queue = useQueueNumbers();
	const used = (apps ?? []).filter(({ cleanup_requested_at }) => !cleanup_requested_at);
	const settled = useSettled(used, ['production']);

	const rows: Issue[] = [];
	for (const app of used) {
		// Broken until a later one works, also while that one is on its way.
		const last = settled.get(settledKey(app.id, 'production'));
		if (!last || deploymentOutcome(last.state) !== 'failed') continue;
		const latest = app.latest_deployments.production;
		rows.push({
			key: `app:${app.id}`,
			row: (
				<Row
					icon={<XCircleIcon size={20} aria-hidden="true" className="text-danger" />}
					title={text.failed(app.name, last.deployment_number)}
					note={
						<>
							{words.deployment.failures[failureOf(last.state.error_code)][0]}{' '}
							{latest && isGoing(latest) ? (
								text.onItsWay(latest.deployment_number)
							) : (
								<span className="inline-block first-letter:uppercase">
									<DateTime value={last.state.finished_at ?? last.requested_at} />
								</span>
							)}
						</>
					}
				>
					<ButtonLink size="compact" href={deploymentPath(last)}>
						{text.seeWhy}
					</ButtonLink>
				</Row>
			)
		});
	}
	const inState = (state: string) =>
		(targets ?? []).filter((target) => targetState(target) === state);
	for (const target of inState('failed')) {
		rows.push({ key: `target:${target.id}`, row: <FailedTarget target={target} /> });
	}
	for (const { id, name } of inState('configuring')) {
		rows.push({
			key: `target:${id}`,
			row: <Row icon={<Busy />} title={text.settingUp(name)} note={text.settingUpNote} />
		});
	}
	if (queue && queue.failed > 0) {
		rows.push({
			key: 'jobs',
			row: (
				<Row
					icon={<WarningIcon size={20} aria-hidden="true" className="text-warning" />}
					title={`**${text.jobs(queue.failed)}**`}
					note={text.jobsNote}
				>
					<ButtonLink size="compact" href="/jobs/">
						{text.seeJobs}
					</ButtonLink>
				</Row>
			)
		});
	}

	return (
		<Strip>
			<Block icon={FirstAidIcon} title={text.title} count={rows.length}>
				{!apps || !targets ? (
					<Ghosts count={1} className="h-11" />
				) : rows.length > 0 ? (
					<Issues rows={rows} />
				) : (
					<Calm isGood title={text.none} note={text.noneNote} />
				)}
			</Block>
		</Strip>
	);
}

export type Issue = { key: string; row: ReactNode };

export function Issues({ rows }: { rows: Issue[] }) {
	const text = useTexts().overview.attention;
	const [hasAll, setHasAll] = useState(false);
	return (
		<>
			<ul>
				{(hasAll ? rows : rows.slice(0, MOST)).map(({ key, row }) => (
					<li
						key={key}
						className="flex items-center gap-3 border-line py-3.5 not-first:border-t first:pt-0 last:pb-0 @max-[40rem]:flex-wrap @max-[40rem]:items-start"
					>
						{row}
					</li>
				))}
			</ul>
			{rows.length > MOST && !hasAll && (
				<Button size="compact" className="mt-4" onClick={() => setHasAll(true)}>
					{text.showAll(rows.length)}
				</Button>
			)}
		</>
	);
}

type RowProps = { icon: ReactNode; title: string; note: ReactNode; children?: ReactNode };

/** One thing to look at, with its buttons at the end. It stands in an `Issues` list. */
export const Row = ({ icon, title, note, children }: RowProps) => (
	<>
		<span className="mt-px grid w-5 shrink-0 place-items-center">{icon}</span>
		<div className="grid min-w-0 flex-[1_1_13rem] gap-px [overflow-wrap:anywhere]">
			<p>
				<Rich>{title}</Rich>
			</p>
			<div className="text-sm text-muted">{note}</div>
		</div>
		{children && (
			<div className="flex shrink-0 flex-row-reverse items-center gap-x-4 @max-[40rem]:w-full @max-[40rem]:flex-row @max-[40rem]:pl-8">
				{children}
			</div>
		)}
	</>
);

function FailedTarget({ target }: { target: Target }) {
	const { overview, actions } = useTexts();
	const text = overview.attention;
	const client = useQueryClient();
	const [isAsking, setIsAsking] = useState(false);
	const [problem, setProblem] = useState('');

	const setUpAgain = async () => {
		setIsAsking(true);
		setProblem('');
		try {
			await api('POST', `/targets/${target.id}/reconfigure`);
			await client.invalidateQueries({ queryKey: ['targets'] });
		} catch (error) {
			if (!(error instanceof ApiError)) throw error;
			setProblem(error.code === 'offline' ? actions.offline : actions.failed);
		}
		setIsAsking(false);
	};

	return (
		<Row
			icon={<XCircleIcon size={20} aria-hidden="true" className="text-danger" />}
			title={text.target(target.name)}
			note={
				problem ? (
					<span role="alert" className="text-danger">
						{problem}
					</span>
				) : (
					text.targetNote
				)
			}
		>
			<Button size="compact" isLoading={isAsking} loadingLabel={text.sending} onClick={setUpAgain}>
				{text.setUp}
			</Button>
			<Link
				href={`/targets/${target.id}/`}
				className="inline-flex min-h-9 items-center text-muted underline underline-offset-4 hover:text-foreground pointer-coarse:min-h-11"
			>
				{text.details}
			</Link>
		</Row>
	);
}
