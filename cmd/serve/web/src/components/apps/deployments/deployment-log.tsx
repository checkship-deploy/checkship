'use client';

import {
	ArrowLineDownIcon,
	ArrowUUpLeftIcon,
	CheckIcon,
	CopyIcon,
	DownloadSimpleIcon,
	TerminalWindowIcon,
	TextTIcon
} from '@phosphor-icons/react/ssr';
import { memo, useState } from 'react';
import { DetailSection } from '@/components/layout/detail';
import { useNote } from '@/components/layout/panes';
import { SectionLoader } from '@/components/states/loaders';
import { Button } from '@/components/ui/button';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { Marked, wantedWords } from '@/components/ui/marked';
import { RowMenu } from '@/components/ui/menu';
import { Notice } from '@/components/ui/notice';
import { SearchField } from '@/components/ui/search-field';
import { TickBox } from '@/components/ui/tick-box';
import { copyText } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import { compactProgress, readLines, searchLines, type Level } from '@/lib/deployment-logs';
import { saveFile } from '@/lib/save-file';
import { useTexts } from '@/lib/texts';
import { useNewest } from '@/lib/use-newest';
import type { DeploymentLog as Log } from '@/lib/use-deployment-log';

type DeploymentLogProps = {
	log: Log;
	/** The name of the file it is saved in. */
	file: string;
	isRunning: boolean;
};

/** Everything a deployment wrote, as it writes it. */
export function DeploymentLog({ log, file, isRunning }: DeploymentLogProps) {
	const { apps, actions } = useTexts();
	const text = apps.deployment.log;
	const note = useNote();
	const [query, setQuery] = useState('');
	const [onlyErrors, setOnlyErrors] = useState(false);
	const [isWrapped, setIsWrapped] = useState(true);
	const [isAtEnd, setIsAtEnd] = useState(true);

	// A download is one line that moves. Copying gives everything that was written.
	const compact = compactProgress(log.text);
	const lines = readLines(compact.text);
	const shown = searchLines(lines, query, onlyErrors);
	const words = wantedWords(query);
	const errors = lines.filter(({ isError }) => isError).length;
	const isLive = isRunning || log.status === 'live';

	// Stays with the newest lines, unless the reader scrolled up.
	const { box, onScroll } = useNewest<HTMLOListElement>(
		compact.text,
		isLive && isAtEnd,
		setIsAtEnd
	);

	const showAll = () => {
		setQuery('');
		setOnlyErrors(false);
	};

	return (
		<DetailSection
			icon={TerminalWindowIcon}
			title={text.title}
			end={
				<div className="flex items-center gap-3">
					{isLive && (
						<span role="status" className="flex items-center gap-2 text-muted">
							<DotMatrixLoader />
							{log.status === 'lost' ? text.reconnecting : text.live}
						</span>
					)}
					{lines.length > 0 && (
						<RowMenu
							of={text.title}
							groups={[
								[
									{
										icon: CopyIcon,
										label: text.copy,
										onSelect: async () =>
											note((await copyText(log.text)) ? text.copied : text.refused)
									},
									{
										icon: DownloadSimpleIcon,
										label: text.download,
										onSelect: () => saveFile(file, log.text)
									}
								],
								[
									{
										icon: isWrapped ? CheckIcon : TextTIcon,
										label: text.wrap,
										onSelect: () => setIsWrapped(!isWrapped)
									}
								]
							]}
						/>
					)}
				</div>
			}
		>
			{log.status === 'failed' ? (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<Notice>{text.failed}</Notice>
					<Button
						size="compact"
						isLoading={log.isRetrying}
						loadingLabel={actions.tryingAgain}
						onClick={log.retry}
					>
						{actions.tryAgain}
					</Button>
				</div>
			) : lines.length === 0 ? (
				log.status === 'lost' ? (
					<p role="status" className="flex items-center gap-2.5">
						<DotMatrixLoader />
						{text.lost}
					</p>
				) : log.status === 'over' ? (
					<p className="text-muted">{text.none}</p>
				) : (
					<SectionLoader label={text.loading} />
				)
			) : (
				<>
					<div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-3">
						<SearchField
							label={text.search}
							placeholder={text.searchHint}
							value={query}
							onChange={setQuery}
							hasShortcut={false}
							className="max-w-sm flex-[1_1_13rem]"
						/>
						<TickBox
							label={text.onlyErrors(errors)}
							isTicked={onlyErrors}
							onChange={setOnlyErrors}
						/>
						<span role="status" className="text-sm text-muted tabular-nums">
							{shown.length === lines.length
								? text.lines(lines.length)
								: text.linesOf(shown.length, lines.length)}
						</span>
					</div>
					<div className="relative">
						<ol
							ref={box}
							tabIndex={0}
							aria-label={text.label}
							onScroll={isLive ? onScroll : undefined}
							className={cn(
								'max-h-[70vh] min-h-40 overflow-auto rounded-md bg-subtle py-3 font-mono text-sm/5',
								isWrapped ? 'whitespace-pre-wrap' : 'whitespace-pre'
							)}
						>
							{shown.map(({ id, level, text, isError }) => (
								<Line key={id} level={level} isError={isError} query={words.join(' ')}>
									{text}
								</Line>
							))}
							{shown.length === 0 && (
								<li className="grid justify-items-start gap-3 px-4 py-2 font-sans whitespace-normal [&_button]:bg-selected">
									{onlyErrors && !query.trim() ? text.noErrors : text.noMatch}
									<Button
										size="compact"
										icon={<ArrowUUpLeftIcon size={16} aria-hidden="true" />}
										onClick={showAll}
									>
										{text.showAll}
									</Button>
								</li>
							)}
						</ol>
						{isLive && !isAtEnd && (
							<Button
								size="compact"
								icon={<ArrowLineDownIcon size={16} aria-hidden="true" />}
								onClick={() => setIsAtEnd(true)}
								className="absolute bottom-3 left-1/2 -translate-x-1/2 border-control bg-background"
							>
								{text.newest}
							</Button>
						)}
					</div>
					{compact.collapsed > 0 && (
						<p className="mt-3 max-w-[75ch] text-sm text-muted">{text.compacted}</p>
					)}
				</>
			)}
		</DetailSection>
	);
}

type LineProps = { level?: Level; isError: boolean; query: string; children: string };

/** Drawn again only when it changes: a log can have thousands of them. */
const Line = memo(function Line({ level, isError, query, children }: LineProps) {
	const { levels } = useTexts().apps.deployment.log;
	return (
		<li
			className={cn(
				'grid min-w-fit grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 px-4 py-px [content-visibility:auto] [contain-intrinsic-height:auto_1.375rem] @max-[34rem]:grid-cols-1',
				isError && 'bg-danger/10',
				level === 'step' && 'font-semibold'
			)}
		>
			<span
				className={cn(
					'text-muted select-none',
					!level && '@max-[34rem]:hidden',
					level === 'error' && 'text-danger',
					level === 'warn' && 'text-warning'
				)}
			>
				{level && levels[level]}
			</span>
			<span className="min-w-0 [overflow-wrap:anywhere]">
				<Marked words={wantedWords(query)}>{children}</Marked>
			</span>
		</li>
	);
});
