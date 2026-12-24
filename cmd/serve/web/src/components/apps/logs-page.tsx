'use client';

import {
	ArrowElbowDownLeftIcon,
	ArrowLineDownIcon,
	ArrowSquareOutIcon,
	ArrowUUpLeftIcon,
	ArrowsClockwiseIcon,
	CheckCircleIcon,
	CheckIcon,
	ClockIcon,
	CopyIcon,
	DownloadSimpleIcon,
	EraserIcon,
	PauseCircleIcon,
	PauseIcon,
	PlayIcon,
	RocketLaunchIcon,
	StopCircleIcon,
	TextTIcon
} from '@phosphor-icons/react/ssr';
import { useSearchParams } from 'next/navigation';
import { memo, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Alert } from '@/components/layout/detail';
import { EdgeMark } from '@/components/layout/page-header';
import { useNote } from '@/components/layout/panes';
import { EmptyState } from '@/components/states/empty-state';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { Marked } from '@/components/ui/marked';
import { RowMenu } from '@/components/ui/menu';
import { Rich } from '@/components/ui/rich';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select-field';
import { FIELD } from '@/components/ui/text-field';
import { TickBox } from '@/components/ui/tick-box';
import { useEnvironment } from '@/lib/app-queries';
import { copyText } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import type { Environment } from '@/lib/queries';
import {
	DEFAULT_TAIL,
	TAIL_CHOICES,
	copyAll,
	copyOneLine,
	displayTime,
	formatLine,
	logFileName,
	matches,
	parseSearch,
	toLogFile,
	type LineFormat,
	type ViewLine
} from '@/lib/runtime-logs';
import { saveFile } from '@/lib/save-file';
import { useTexts } from '@/lib/texts';
import { useNewest } from '@/lib/use-newest';
import { useRuntimeLogs, useServices, type LogsProblem } from '@/lib/use-runtime-logs';
import { Containers } from './containers';
import { useCurrentApp } from './current-app';
import { EnvironmentSwitch, environmentOf } from './environment';

/** What the reader chose to see. It stays when the lines are loaded again. */
type View = {
	service: string;
	query: string;
	onlyErrors: boolean;
	hasTimes: boolean;
	isWrapped: boolean;
};

export function LogsPage() {
	const query = useSearchParams();
	const [environment, setEnvironment] = useState<Environment>(
		() => environmentOf(query) ?? 'production'
	);
	const [tail, setTail] = useState<number>(DEFAULT_TAIL);
	const [attempt, setAttempt] = useState(0);
	const [view, setView] = useState<View>(() => ({
		service: query.get('service') ?? '',
		query: '',
		onlyErrors: false,
		hasTimes: true,
		isWrapped: true
	}));
	return (
		<Logs
			// Each choice of what to load is a new connection.
			key={`${environment}-${tail}-${attempt}`}
			{...{ environment, tail, view, setTail }}
			setView={(change) => setView((view) => ({ ...view, ...change }))}
			setEnvironment={(environment) => {
				setEnvironment(environment);
				setView((view) => ({ ...view, service: '' }));
			}}
			onRetry={() => setAttempt(attempt + 1)}
		/>
	);
}

type LogsProps = {
	environment: Environment;
	setEnvironment: (environment: Environment) => void;
	tail: number;
	setTail: (tail: number) => void;
	view: View;
	setView: (change: Partial<View>) => void;
	onRetry: () => void;
};

function Logs({ environment, setEnvironment, tail, setTail, view, setView, onRetry }: LogsProps) {
	const { apps } = useTexts();
	const text = apps.logs;
	const { app, ask, setAsk } = useCurrentApp();
	const note = useNote();
	const { live } = useEnvironment(app, environment);
	const { data: services = [] } = useServices(app.id, environment);
	const { status, problem, lines, isCut, received, outOfMemory, clear } = useRuntimeLogs(
		app.id,
		environment,
		tail
	);
	// While paused the lines stay as they were.
	const [held, setHeld] = useState<{ lines: ViewLine[]; received: number }>();
	const [refused, setRefused] = useState<string>();

	const search = parseSearch(view.query);
	const all = held?.lines ?? lines;
	const ofService = view.service ? all.filter(({ service }) => service === view.service) : all;
	const shown = ofService.filter((line) => matches(line, { search, errorsOnly: view.onlyErrors }));
	const errors = ofService.filter(({ error, stream }) => error || stream === 'stderr').length;
	const names = [
		...new Set([...services, ...lines].map(({ service }) => service).filter(Boolean))
	].sort();
	const format: LineFormat = { times: view.hasTimes, service: !view.service && names.length > 1 };
	const isStopped =
		services.length > 0 &&
		services.every(({ state }) => state !== 'running' && state !== 'restarting');
	const isConnecting = status === 'connecting';
	const isLost = status === 'reconnecting';
	const newLines = held ? received - held.received : 0;

	const pause = () => setHeld((held) => held ?? { lines, received });
	const follow = () => setHeld(undefined);

	const copy = async (words: string, done?: string) => {
		const isCopied = await copyText(words);
		setRefused(isCopied ? undefined : words);
		if (isCopied && done) note(done);
		return isCopied;
	};

	const file = logFileName(app.name, environment);

	return (
		<>
			<div className="relative flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-(--gutter) py-3.5">
				<EnvironmentSwitch name="logs-environment" value={environment} onChange={setEnvironment} />
				{!problem && (
					<>
						{names.length > 1 && (
							<Select
								id="logs-service"
								label={text.service}
								options={[['', text.services], ...names.map((name) => [name, name] as const)]}
								value={view.service}
								onChange={(service) => setView({ service })}
								className="flex-[0_1_10.5rem] @max-[40rem]:flex-[1_1_8rem]"
							/>
						)}
						<SearchField
							label={text.search}
							placeholder={text.searchHint}
							value={view.query}
							onChange={(query) => setView({ query })}
							className="flex-[1_1_13rem]"
						/>
						<TickBox
							label={
								<span>
									{text.onlyErrors}{' '}
									{!isConnecting && <span className="text-muted tabular-nums">{errors}</span>}
								</span>
							}
							isTicked={view.onlyErrors}
							onChange={(onlyErrors) => setView({ onlyErrors })}
						/>
						<Select
							id="logs-tail"
							label={text.tail}
							options={TAIL_CHOICES.map((count) => [String(count), text.last(count)])}
							value={String(tail)}
							onChange={(tail) => setTail(Number(tail))}
							className="flex-[0_1_10.5rem] @max-[40rem]:flex-[1_1_9rem]"
						/>
					</>
				)}
				<EdgeMark />
			</div>
			{problem ? (
				<Problem problem={problem} environment={environment} onRetry={onRetry} />
			) : (
				<>
					{services.length > 0 && (
						<Containers
							{...{ services, outOfMemory }}
							chosen={view.service}
							onChoose={(service) => setView({ service })}
						/>
					)}
					{isLost ? (
						<Alert>
							<p role="status" className="flex items-start gap-3">
								<DotMatrixLoader />
								{text.lost}
							</p>
						</Alert>
					) : (
						isStopped && (
							<Alert>
								<p role="status" className="flex max-w-[75ch] flex-1 basis-80 items-start gap-3">
									<StopCircleIcon
										size={16}
										aria-hidden="true"
										className="mt-0.5 shrink-0 text-muted"
									/>
									<span>
										<Rich>{text.allStopped}</Rich>
									</span>
								</p>
								{live && !ask && (
									<Button
										size="compact"
										icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />}
										onClick={() => setAsk({ kind: 'redeploy', deployment: live })}
									>
										{apps.deploy.redeploy}
									</Button>
								)}
							</Alert>
						)
					)}
					<div className="relative flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-(--gutter) py-2">
						<p role="status" className="flex items-center gap-2">
							{isLost || isConnecting ? (
								<>
									<DotMatrixLoader /> {isLost ? text.reconnecting : text.connecting}
								</>
							) : isStopped ? (
								<>
									<StopCircleIcon size={16} aria-hidden="true" className="text-muted" />
									{text.stopped}
								</>
							) : held ? (
								<>
									<PauseCircleIcon size={16} aria-hidden="true" className="text-warning" />
									{text.paused}
								</>
							) : (
								<>
									<CheckCircleIcon size={16} aria-hidden="true" className="text-success" />
									{text.live}
								</>
							)}
						</p>
						{!isConnecting && (
							<span className="text-sm whitespace-nowrap text-muted tabular-nums">
								{text.count(shown.length, all.length)}
							</span>
						)}
						<div className="ml-auto flex min-h-9 items-center gap-2 pointer-coarse:min-h-11">
							{!isConnecting && (!isStopped || held) && (
								<Button
									size="compact"
									icon={
										held ? (
											<PlayIcon size={16} aria-hidden="true" />
										) : (
											<PauseIcon size={16} aria-hidden="true" />
										)
									}
									onClick={held ? follow : pause}
								>
									{held ? text.follow : text.pause}
								</Button>
							)}
							{!isConnecting && (
								<RowMenu
									of={text.menu}
									groups={[
										[
											{
												icon: CopyIcon,
												label: text.copyAll,
												note: text.copyAllNote(shown.length),
												onSelect: () => void copy(copyAll(shown, format), text.copied(shown.length))
											},
											{
												icon: ArrowElbowDownLeftIcon,
												label: text.copyOne,
												note: text.copyOneNote,
												onSelect: () =>
													void copy(copyOneLine(shown, format), text.copied(shown.length))
											},
											{
												icon: DownloadSimpleIcon,
												label: text.download,
												note: file,
												onSelect: () => saveFile(file, toLogFile(shown))
											}
										],
										[
											{
												icon: view.hasTimes ? CheckIcon : ClockIcon,
												label: text.times,
												onSelect: () => setView({ hasTimes: !view.hasTimes })
											},
											{
												icon: view.isWrapped ? CheckIcon : TextTIcon,
												label: text.wrap,
												onSelect: () => setView({ isWrapped: !view.isWrapped })
											},
											{
												icon: EraserIcon,
												label: text.clear,
												note: text.clearNote,
												onSelect: () => {
													clear();
													follow();
												}
											}
										]
									]}
								/>
							)}
						</div>
						<EdgeMark />
					</div>
					<div className="relative">
						<Lines
							{...{ lines: shown, format, isConnecting }}
							words={search.include}
							isWrapped={view.isWrapped}
							isFollowing={!held}
							onFollow={(isFollowing) => {
								if (!isFollowing) pause();
								// At the end of what was held: with nothing new it follows again.
								else if (newLines === 0) follow();
							}}
							onCopy={(line) => copy(formatLine(line, format))}
							before={isCut && <p className="px-(--gutter) py-3 font-sans">{text.dropped}</p>}
							empty={
								isConnecting ? (
									text.connectingLong
								) : all.length > 0 ? (
									<>
										{text.noMatch}
										<Button
											size="compact"
											icon={<ArrowUUpLeftIcon size={16} aria-hidden="true" />}
											onClick={() => setView({ service: '', query: '', onlyErrors: false })}
										>
											{text.showAll}
										</Button>
									</>
								) : (
									text.none
								)
							}
						/>
						{newLines > 0 && (
							<Button
								size="compact"
								icon={<ArrowLineDownIcon size={16} aria-hidden="true" />}
								onClick={follow}
								className="absolute bottom-4 left-1/2 -translate-x-1/2 border-control"
							>
								{text.held(newLines)}
							</Button>
						)}
					</div>
					{refused !== undefined && <ToCopy value={refused} onDone={() => setRefused(undefined)} />}
					<p className="border-t border-line px-(--gutter) py-4 text-sm text-muted">
						{text.source} <span className="pointer-coarse:hidden">{text.keys}</span>
					</p>
				</>
			)}
		</>
	);
}

type LinesProps = {
	lines: ViewLine[];
	format: LineFormat;
	words: string[];
	isWrapped: boolean;
	isConnecting: boolean;
	isFollowing: boolean;
	onFollow: (isFollowing: boolean) => void;
	onCopy: (line: ViewLine) => Promise<boolean>;
	before: ReactNode;
	/** Instead of the lines when there are none. */
	empty: ReactNode;
};

const MOVES: Record<string, number> = {
	ArrowDown: 1,
	ArrowUp: -1,
	PageDown: 20,
	PageUp: -20,
	Home: -Infinity,
	End: Infinity
};

function Lines({
	lines,
	format,
	words,
	isWrapped,
	isConnecting,
	isFollowing,
	onFollow,
	onCopy,
	before,
	empty
}: LinesProps) {
	const text = useTexts().apps.logs;
	const { box, onScroll } = useNewest<HTMLOListElement>(lines, isFollowing, onFollow);
	// One line can be reached with Tab. The arrows move from it to the others.
	const [chosen, setChosen] = useState<number>();
	const [copied, setCopied] = useState<number>();
	const active = lines.some(({ id }) => id === chosen) ? chosen : lines.at(-1)?.id;

	useEffect(() => {
		if (copied === undefined) return;
		const timer = setTimeout(() => setCopied(undefined), 1600);
		return () => clearTimeout(timer);
	}, [copied]);

	const indexOf = (target: EventTarget) => {
		const id = (target as HTMLElement).closest<HTMLElement>('[data-line]')?.dataset.line;
		return lines.findIndex((line) => String(line.id) === id);
	};
	const copy = async (line: ViewLine) => {
		if (await onCopy(line)) setCopied(line.id);
	};
	const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
		const index = indexOf(event.target);
		if (index < 0 || event.ctrlKey || event.metaKey || event.altKey) return;
		const isOnLine = (event.target as HTMLElement).tagName === 'LI';
		if (isOnLine && (event.key === 'Enter' || event.key === 'c')) {
			event.preventDefault();
			void copy(lines[index]);
			return;
		}
		const step = MOVES[event.key];
		if (step === undefined) return;
		event.preventDefault();
		const next = Math.max(0, Math.min(lines.length - 1, index + step));
		if (next < index) onFollow(false);
		setChosen(lines[next].id);
		box.current?.querySelector<HTMLElement>(`[data-line="${lines[next].id}"]`)?.focus();
	};

	return (
		<>
			<ol
				ref={box}
				aria-label={text.list}
				aria-busy={isConnecting || undefined}
				onScroll={onScroll}
				onKeyDown={onKeyDown}
				onClick={(event) => {
					if (!(event.target as HTMLElement).closest('button')) return;
					const line = lines[indexOf(event.target)];
					if (line) void copy(line);
				}}
				className="h-[max(24rem,calc(100svh-24rem))] overflow-auto py-2 font-mono text-sm/5 [scrollbar-width:thin] @max-[40rem]:h-[max(24rem,calc(100svh-16rem))]"
			>
				{before && <li className="text-muted">{before}</li>}
				{lines.map((line) => (
					<Line
						key={line.id}
						id={line.id}
						time={format.times ? line.time : undefined}
						service={format.service ? line.service : undefined}
						isError={line.error || line.stream === 'stderr'}
						isStderr={line.stream === 'stderr'}
						isCut={line.truncated}
						isWrapped={isWrapped}
						isActive={line.id === active}
						isCopied={line.id === copied}
						words={words.join(' ')}
						copyLabel={text.copyLine}
						cutLabel={text.cutLine}
					>
						{line.text}
					</Line>
				))}
				{lines.length === 0 && (
					<li className="grid justify-items-start gap-3 px-(--gutter) py-3 font-sans text-base text-muted">
						{empty}
					</li>
				)}
			</ol>
			<span role="status" className="sr-only">
				{copied !== undefined && text.lineCopied}
			</span>
		</>
	);
}

type LineProps = {
	id: number;
	time?: string;
	service?: string;
	isError: boolean;
	isStderr: boolean;
	isCut?: boolean;
	isWrapped: boolean;
	isActive: boolean;
	isCopied: boolean;
	words: string;
	copyLabel: string;
	cutLabel: string;
	children: string;
};

/** Drawn again only when it changes: there can be 5,000 of them. */
const Line = memo(function Line({
	id,
	time,
	service,
	isError,
	isStderr,
	isCut,
	isWrapped,
	isActive,
	isCopied,
	words,
	copyLabel,
	cutLabel,
	children
}: LineProps) {
	return (
		<li
			data-line={id}
			tabIndex={isActive ? 0 : -1}
			className={cn(
				'group relative flex gap-x-3 py-[0.1875rem] pr-14 pl-(--gutter) -outline-offset-2 outline-control hover:bg-subtle focus-visible:bg-subtle focus-visible:outline-2',
				'[contain-intrinsic-size:auto_1.625rem] [content-visibility:auto] @max-[40rem]:py-1.5',
				isWrapped ? 'whitespace-pre-wrap @max-[40rem]:flex-wrap' : 'w-max min-w-full whitespace-pre'
			)}
		>
			{time && (
				<time dateTime={time} className="w-26 shrink-0 text-muted tabular-nums">
					{displayTime(time)}
				</time>
			)}
			{service && (
				<span title={service} className="w-26 shrink-0 truncate text-muted">
					{service}
				</span>
			)}
			<span
				className={cn(
					'min-w-0 [overflow-wrap:anywhere]',
					isWrapped && '@max-[40rem]:basis-full',
					isError && 'text-danger'
				)}
			>
				{isStderr && (
					<span className="mr-1.5 rounded-md border border-current px-1 text-xs">stderr</span>
				)}
				<Marked words={words ? words.split(' ') : []}>{children}</Marked>
				{isCut && <small className="block font-sans text-sm text-muted">{cutLabel}</small>}
			</span>
			<button
				type="button"
				tabIndex={-1}
				aria-label={copyLabel}
				className={cn(
					'absolute top-0 right-6 grid h-6.5 w-7 place-items-center text-muted opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 hover:text-foreground focus-visible:opacity-100',
					'pointer-coarse:right-0 pointer-coarse:size-11 pointer-coarse:opacity-100'
				)}
			>
				{isCopied ? (
					<CheckIcon size={14} aria-hidden="true" className="text-success" />
				) : (
					<CopyIcon size={14} aria-hidden="true" />
				)}
			</button>
		</li>
	);
});

/** The text itself, for when the browser doesn't let a page copy. */
function ToCopy({ value, onDone }: { value: string; onDone: () => void }) {
	const text = useTexts().apps.logs;
	const area = useRef<HTMLTextAreaElement>(null);
	useEffect(() => {
		area.current?.focus();
		area.current?.select();
	}, [value]);
	return (
		<div className="grid justify-items-start gap-3 border-t border-line px-(--gutter) py-4">
			<label htmlFor="logs-to-copy" className="font-medium">
				{text.fallback}
			</label>
			<textarea
				ref={area}
				id="logs-to-copy"
				readOnly
				rows={4}
				value={value}
				className={cn(FIELD, 'w-full p-3 font-mono text-sm/5')}
			/>
			<Button size="compact" onClick={onDone}>
				{text.done}
			</Button>
		</div>
	);
}

type ProblemProps = { problem: LogsProblem; environment: Environment; onRetry: () => void };

/** Why there is nothing to read. */
function Problem({ problem, environment, onRetry }: ProblemProps) {
	const { apps, actions, common } = useTexts();
	const text = apps.logs;
	const { app } = useCurrentApp();
	const name = common.environments[environment].toLowerCase();

	if (problem === 'no_containers') {
		return (
			<EmptyState
				isNested
				scene="deploy"
				title={text.nothing}
				description={text.nothingReason(name)}
				action={
					<ButtonLink
						href={`/apps/${app.id}/deployments/new/?environment=${environment}`}
						icon={<RocketLaunchIcon size={16} aria-hidden="true" />}
					>
						{apps.overview.deployTo(name)}
					</ButtonLink>
				}
			/>
		);
	}
	if (problem === 'logs_unavailable') {
		return (
			<EmptyState
				isNested
				scene="blocked"
				title={text.closed}
				description={<span role="alert">{text.closedReason}</span>}
				action={
					<a
						href="https://docs.docker.com/engine/logging/configure/"
						target="_blank"
						rel="noreferrer"
						className="inline-flex items-center gap-2 underline underline-offset-4"
					>
						{text.drivers}
						<ArrowSquareOutIcon size={16} aria-hidden="true" />
					</a>
				}
			/>
		);
	}
	const isTooMany = problem === 'too_many_streams';
	return (
		<EmptyState
			isNested
			scene={isTooMany ? 'blocked' : 'failed'}
			title={isTooMany ? text.tooMany : text.failed}
			description={<span role="alert">{isTooMany ? text.tooManyReason : text.failedReason}</span>}
			action={
				<Button icon={<ArrowsClockwiseIcon size={16} aria-hidden="true" />} onClick={onRetry}>
					{actions.tryAgain}
				</Button>
			}
		/>
	);
}
