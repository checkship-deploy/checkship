'use client';

import { TimerIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { useState } from 'react';
import { AppMark } from '@/components/apps/mark';
import { Block, Busy, Ghosts, NotLoaded, Strip, useAge } from '@/components/overview/parts';
import { Button } from '@/components/ui/button';
import { TwoLines } from '@/components/ui/data-table';
import { Question } from '@/components/ui/question';
import { Rich } from '@/components/ui/rich';
import { RowIcon } from '@/components/ui/row-icon';
import { Tooltip } from '@/components/ui/tooltip';
import { api } from '@/lib/api';
import type { Backup } from '@/lib/app-queries';
import {
	ageOf,
	isCancelled,
	isGood,
	minutesSince,
	placeOnRuler,
	RULER_MINUTES,
	usualSeconds,
	type Age,
	type Place
} from '@/lib/backups';
import { cn } from '@/lib/cn';
import { formatDuration } from '@/lib/dates';
import { useApps } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import {
	Clock,
	MARKS,
	State,
	useBackupActions,
	useBackupState,
	useRefusals,
	useShortDate,
	useSize
} from './parts';
import type { usePlaces } from './use-places';

// Shape and color both say it: what is not covered is hollow.
const FILLS: Record<Age, string> = {
	day: 'bg-brand',
	week: 'bg-brand/45',
	old: 'bg-control',
	never: 'border-[1.5px] border-danger'
};
const GAPS: Record<Age, string> = {
	day: 'bg-brand/22',
	week: 'bg-brand/22',
	old: 'border border-control bg-selected',
	never: 'border-[1.5px] border-dashed border-danger'
};
/** The days with a name on the ruler, in minutes. */
const MARKED = [43_200, 20_160, 10_080, 1_440, 0];

/** More dots than this only cover each other. */
const MOST_DOTS = 60;
/** Longer lists stay closed at first. */
const MOST = 8;

/** The names of the days, above every ruler under it. */
export function RulerScale({ className }: { className?: string }) {
	const { scale } = useTexts().backups.reach;
	return (
		<div aria-hidden="true" className={cn('relative h-5 text-sm text-muted', className)}>
			{MARKED.map((minutes, index) => (
				<span
					key={minutes}
					className={cn(
						'absolute whitespace-nowrap',
						index === MARKED.length - 1 ? '-translate-x-full' : index > 0 && '-translate-x-1/2'
					)}
					style={{ left: `${placeOnRuler(minutes)}%` }}
				>
					{scale[index]}
				</span>
			))}
		</div>
	);
}

type RulerProps = {
	backups: Backup[];
	now: number;
	/** The pages of the backups. */
	home?: string;
	/** The one on this page. */
	current?: string;
	className?: string;
};

/** The backups of one environment, now on the right. The bar is what going back would lose. */
export function Ruler({ backups, now, home = '/backups/', current, className }: RulerProps) {
	const text = useTexts().backups.reach;
	const date = useShortDate();
	const size = useSize();
	const last = backups.find(isGood);
	const age = ageOf({ last }, now);
	const isBusy = backups.some(({ status }) => status === 'running' || status === 'pending');
	const shown = backups
		.filter(
			(one) =>
				(isGood(one) || (one.status === 'failed' && !isCancelled(one))) &&
				minutesSince(one.requested_at, now) <= RULER_MINUTES
		)
		.slice(0, MOST_DOTS)
		.toReversed();
	return (
		<div className={cn('relative', className)}>
			{MARKED.slice(1).map((minutes) => (
				<i
					key={minutes}
					className={cn('absolute inset-y-0 border-l border-line', !minutes && 'border-control')}
					style={{ left: `${placeOnRuler(minutes)}%` }}
				/>
			))}
			<i className="absolute inset-x-0 top-1/2 border-t border-control" />
			<i
				className={cn('absolute top-1/2 right-0 h-2.5 -translate-y-1/2', GAPS[age])}
				style={{ left: last ? `${placeOnRuler(minutesSince(last.requested_at, now))}%` : 0 }}
			/>
			{shown.map((one) => {
				const isHere = one.id === current;
				const more = isGood(one) ? size(one.result?.size ?? 0) : text.pointFailed;
				const label = text.point(one.app.name, date(one.requested_at), more);
				return (
					<Tooltip key={one.id} label={label} side="top">
						<Link
							href={`${home}${one.id}/`}
							aria-label={label}
							aria-current={isHere ? 'page' : undefined}
							// One stop with the keyboard. The list has them all.
							tabIndex={one === last || isHere ? undefined : -1}
							className={cn(
								'absolute top-1/2 size-3 -translate-1/2 rounded-md border-2 outline-offset-2 hover:outline-2 hover:outline-foreground',
								one === last ? 'border-brand bg-brand' : 'bg-background',
								one !== last && (isGood(one) ? 'border-brand' : 'border-danger'),
								isHere && 'outline-2 outline-foreground'
							)}
							style={{ left: `${placeOnRuler(minutesSince(one.requested_at, now))}%` }}
						/>
					</Tooltip>
				);
			})}
			{isBusy && (
				<i className="absolute top-1/2 left-full size-3 -translate-1/2 rounded-md border-2 border-dashed border-brand bg-background motion-safe:animate-[spin_4s_linear_infinite]" />
			)}
		</div>
	);
}

const COLUMNS =
	'grid items-center gap-x-4 @min-[48rem]:grid-cols-[minmax(9rem,12rem)_minmax(0,1fr)_11rem_7rem] @min-[58rem]:grid-cols-[minmax(11rem,15rem)_minmax(0,1fr)_12.5rem_7rem] @min-[58rem]:gap-x-6';

type ReachProps = ReturnType<typeof usePlaces> & { backups?: Backup[] };

/** How far back someone can go, for each environment that keeps data. */
export function Reach({ found, now, query, backups = [] }: ReachProps) {
	const text = useTexts().backups.reach;
	const { data: apps = [] } = useApps();
	const [hasAll, setHasAll] = useState(false);
	const [asked, setAsked] = useState<string>();
	const places = found?.places ?? [];
	const isFirstLook = !found || (places.length === 0 && found.isReading);

	return (
		<Strip>
			<Block icon={TimerIcon} title={text.title} className="pb-5">
				{!query.data && query.errorUpdateCount > 0 ? (
					<NotLoaded query={query}>{text.notLoaded}</NotLoaded>
				) : isFirstLook ? (
					<>
						<p role="status" className="sr-only">
							{text.reading}
						</p>
						<Ghosts count={5} className="h-12" />
					</>
				) : places.length === 0 ? (
					<p className="text-muted">{text.none}</p>
				) : (
					<>
						<Sum places={places} now={now} />
						<div className={cn(COLUMNS, 'mt-5')}>
							<RulerScale className="mb-1.5 @min-[48rem]:col-start-2" />
						</div>
						<ol>
							{(hasAll ? places : places.slice(0, MOST)).map((place) =>
								asked === place.key ? (
									<li
										key={place.key}
										className="-mx-(--gutter) border-t border-line bg-subtle px-(--gutter) py-4 [&_button:last-child]:bg-selected"
									>
										<Quick place={place} backups={backups} onClose={() => setAsked(undefined)} />
									</li>
								) : (
									<PlaceRow
										key={place.key}
										place={place}
										now={now}
										mark={<AppMark app={apps.find(({ id }) => id === place.app.id)!} />}
										onAsk={() => setAsked(place.key)}
									/>
								)
							)}
						</ol>
						{places.length > MOST && !hasAll && (
							<Button size="compact" className="my-3" onClick={() => setHasAll(true)}>
								{text.all(places.length)}
							</Button>
						)}
						<p className="mt-3 text-sm text-muted">
							{text.legend} {found && found.unread > 0 && text.unread(found.unread)}
						</p>
						{found?.isReading && (
							<p role="status" className="mt-2 flex items-center gap-2.5 text-sm text-muted">
								<Busy />
								{text.reading}
							</p>
						)}
					</>
				)}
			</Block>
		</Strip>
	);
}

/** How many of them are recent, out of all. */
function Sum({ places, now }: { places: Place[]; now: number }) {
	const text = useTexts().backups.reach;
	const count = (age: Age) => places.filter((place) => ageOf(place, now) === age).length;
	const recent = count('day') + count('week');
	const shown = (['day', 'week', 'old', 'never'] as const).filter(count);
	return (
		<div className="grid gap-x-12 gap-y-4 @min-[58rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] @min-[58rem]:items-end">
			<p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
				<b className="text-2xl font-semibold tracking-tight tabular-nums">
					{text.of(recent, places.length)}
				</b>
				<span className="text-muted">{text.recent(recent)}</span>
			</p>
			<div className="grid gap-2.5">
				<span aria-hidden="true" className="flex h-3 gap-0.5">
					{shown.map((age) => (
						<i key={age} className={cn('min-w-1.5', FILLS[age])} style={{ flex: count(age) }} />
					))}
				</span>
				<p className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted tabular-nums">
					{shown.map((age) => (
						<span key={age} className="flex items-center gap-2">
							<i className={cn('size-2.5', FILLS[age])} />
							{count(age)} {text.ages[age]}
						</span>
					))}
				</p>
			</div>
		</div>
	);
}

type PlaceRowProps = { place: Place; now: number; mark: React.ReactNode; onAsk: () => void };

function PlaceRow({ place, now, mark, onAsk }: PlaceRowProps) {
	const { backups, common } = useTexts();
	const text = backups.reach;
	const { app, environment, busy } = place;
	const search = new URLSearchParams({ app: app.id, environment });
	return (
		<li
			className={cn(
				COLUMNS,
				'min-h-17 border-t border-line',
				'@max-[48rem]:grid-cols-[minmax(0,1fr)_auto] @max-[48rem]:gap-y-2 @max-[48rem]:py-3.5'
			)}
		>
			<div className="flex min-w-0 items-center gap-3">
				<RowIcon className="@max-[48rem]:hidden">{mark}</RowIcon>
				<TwoLines note={common.environments[environment]}>
					<Link
						href={`/backups/all/?${search}`}
						className="font-medium underline-offset-4 hover:underline"
					>
						{app.name}
					</Link>
				</TwoLines>
			</div>
			<Ruler
				backups={place.backups}
				now={now}
				className="h-7 @max-[48rem]:col-span-2 @max-[48rem]:row-start-3 @min-[48rem]:h-17"
			/>
			<PlaceState place={place} now={now} />
			<div className="justify-self-end @max-[48rem]:col-start-2 @max-[48rem]:row-span-2 @max-[48rem]:row-start-1 @max-[48rem]:self-start">
				{!busy && (
					<Button
						size="compact"
						aria-label={text.backUpOf(app.name, common.environments[environment])}
						onClick={onAsk}
					>
						{text.backUp}
					</Button>
				)}
			</div>
		</li>
	);
}

/** When it was backed up, or how the one on its way goes. */
function PlaceState({ place, now }: { place: Place; now: number }) {
	const text = useTexts().backups.reach;
	const age = useAge();
	const size = useSize();
	const stateOf = useBackupState();
	const { last, busy } = place;
	const latest = place.backups.find((one) => !isCancelled(one));

	let state = <State of={[MARKS.bad, text.never]} />;
	let note = text.nothing;
	if (busy) {
		const [icon, words] = stateOf(busy);
		const clock = busy.started_at && <Clock since={busy.started_at} />;
		state = (
			<State
				of={[
					icon,
					<span key="words" className="tabular-nums">
						{words}
						{clock && <>, {clock}</>}
					</span>
				]}
			/>
		);
		note = last ? text.before(age(last.requested_at)) : text.first;
	} else if (last) {
		const kind = ageOf(place, now);
		const icon = { day: MARKS.good, week: MARKS.plain, old: MARKS.warning, never: null }[kind];
		state = <State of={[icon, age(last.requested_at)]} />;
		note =
			latest?.status === 'failed'
				? text.lastFailed
				: `${size(last.result?.size ?? 0)}, ${stateOf(last)[1].toLowerCase()}`;
	}
	return (
		<div className="grid min-w-0 gap-px @max-[48rem]:col-start-1 @max-[48rem]:row-start-2">
			{state}
			<span className="text-sm text-muted">{note}</span>
		</div>
	);
}

type QuickProps = { place: Place; backups: Backup[]; onClose: () => void };

/** All volumes, the safe way. Anything else has a page of its own. */
function Quick({ place, backups, onClose }: QuickProps) {
	const texts = useTexts();
	const text = texts.backups.quick;
	const refusals = useRefusals();
	const { refresh } = useBackupActions();
	const { app, environment } = place;
	const usual = usualSeconds(backups, app.id, environment);

	const start = async () => {
		await api('POST', `/apps/${app.id}/backups`, {
			environment,
			volumes: [],
			stop_containers: true
		});
		await refresh();
		onClose();
	};
	return (
		<Question
			isSafe
			text={
				<Rich>
					{text.question(
						app.name,
						texts.backups.inEnvironment[environment],
						usual === undefined ? '' : formatDuration(usual)
					)}
				</Rich>
			}
			confirm={text.confirm}
			confirming={text.sending}
			refusals={refusals}
			onConfirm={start}
			onCancel={onClose}
		>
			<p className="text-sm">
				<Link
					href={`/backups/new/?${new URLSearchParams({ app: app.id, environment })}`}
					className="inline-flex items-center underline underline-offset-4 pointer-coarse:min-h-11"
				>
					{text.choose}
				</Link>
			</p>
		</Question>
	);
}
