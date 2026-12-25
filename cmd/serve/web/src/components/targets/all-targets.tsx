'use client';

import { HardDrivesIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { FleetYard } from '@/components/brand/yards';
import { DailyChart } from '@/components/deployments/daily-chart';
import { Alert, DetailHeader, DetailSection, Numbers } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { ButtonLink } from '@/components/ui/button-link';
import { Key } from '@/components/ui/days-chart';
import { Notice } from '@/components/ui/notice';
import { Rich } from '@/components/ui/rich';
import { useApps, useSummaries, useSummary, type Target } from '@/lib/queries';
import { targetState, usesOf } from '@/lib/targets';
import { useTexts } from '@/lib/texts';
import { countEnvironments, loadsOf, usePercent } from './facts';

export function AllTargets({ targets }: { targets: Target[] }) {
	const { targets: text, common } = useTexts();
	const { data: apps = [] } = useApps();
	const { data: summary, isError } = useSummary();
	const percent = usePercent();
	const uses = targets.map(({ id }) => usesOf(apps, id));
	const { numbers } = text;
	const environments = countEnvironments(uses.flat());
	const isReady = (target: Target) => targetState(target) === 'ready';

	return (
		<>
			<DetailHeader title={text.all}>{text.description}</DetailHeader>
			<div className="relative grid justify-items-center border-b border-line px-(--gutter) py-5">
				<FleetYard
					servers={targets.map((target, index) => ({
						id: target.id,
						name: target.name,
						state: targetState(target),
						loads: loadsOf(uses[index])
					}))}
				/>
				<div className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted">
					<Key
						items={[
							['bg-brand', text.key.runs],
							['bg-(--failed-left)', text.key.failed],
							['border border-control bg-(--slab-left)', text.key.waits]
						]}
					/>
					<span>{text.key.note}</span>
				</div>
				<EdgeMark />
			</div>
			{targets
				.filter((target) => targetState(target) === 'failed')
				.map(({ id, name }) => (
					<Alert key={id}>
						<Notice>
							<Rich>{text.down(name)}</Rich>
						</Notice>
						<ButtonLink href={`/targets/${id}/`} size="compact">
							{text.seeWhy}
						</ButtonLink>
					</Alert>
				))}
			<Numbers
				cells={[
					{
						value: numbers.readyOf(targets.filter(isReady).length, targets.length),
						label: numbers.ready
					},
					{
						value: environments,
						label: numbers.environments(environments),
						note: common.applications(new Set(uses.flat().map(({ app }) => app.id)).size)
					},
					{
						value: summary?.current.deployments ?? '–',
						label: numbers.deployments(summary?.current.deployments ?? 0),
						note: numbers.period
					},
					{
						value: percent(summary?.current.success_rate),
						label: numbers.worked,
						note: summary && numbers.failed(summary.current.failed)
					}
				]}
			/>
			<DailyChart summary={summary} isError={isError} />
			<Shares targets={targets} />
		</>
	);
}

// One request for each target. Fine for the few targets of one server; a list of dozens would
// need the numbers of all targets in one answer.
function Shares({ targets }: { targets: Target[] }) {
	const { targets: text } = useTexts();
	const percent = usePercent();
	const summaries = useSummaries(targets.map(({ id }) => id));
	const rows = targets
		.map((target, index) => ({ target, current: summaries[index].data?.current }))
		.toSorted((a, b) => (b.current?.deployments ?? 0) - (a.current?.deployments ?? 0));
	const most = Math.max(1, ...rows.map(({ current }) => current?.deployments ?? 0));

	return (
		<DetailSection icon={HardDrivesIcon} title={text.byTarget}>
			<ul className="grid">
				{rows.map(({ target, current }) => (
					<li
						key={target.id}
						className="grid min-h-10 grid-cols-[6rem_minmax(0,1fr)_2rem] items-center gap-4 @min-[40rem]:grid-cols-[8rem_minmax(0,1fr)_2.5rem_7rem]"
					>
						<Link
							href={`/targets/${target.id}/`}
							className="truncate font-medium underline-offset-4 hover:underline"
						>
							{target.name}
						</Link>
						<span aria-hidden="true" className="h-3 border-l border-control">
							<i
								className="block h-full bg-brand"
								style={{ width: `${((current?.deployments ?? 0) / most) * 100}%` }}
							/>
						</span>
						<span className="text-right tabular-nums">{current?.deployments ?? '–'}</span>
						<span className="text-sm text-muted @max-[40rem]:hidden">
							{current &&
								(current.deployments > 0
									? text.workedShare(percent(current.success_rate))
									: text.noneYet)}
						</span>
					</li>
				))}
			</ul>
		</DetailSection>
	);
}
