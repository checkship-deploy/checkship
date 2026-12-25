'use client';

import type { Icon } from '@phosphor-icons/react';
import {
	BroadcastIcon,
	CheckCircleIcon,
	TrayIcon,
	WifiSlashIcon,
	XCircleIcon
} from '@phosphor-icons/react/ssr';
import type { UseQueryResult } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { EdgeMark } from '@/components/layout/page-header';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { cn } from '@/lib/cn';
import { formatDate, formatDuration } from '@/lib/dates';
import { RETRY } from '@/lib/overview-queries';
import { useTexts } from '@/lib/texts';
import type { LiveStatus } from '@/lib/use-live';
import { useNow } from '@/lib/use-now';
import { usePreferences } from '@/lib/use-preferences';

type BlockProps = {
	icon: Icon;
	title: string;
	/** How many there are, beside the title. */
	count?: number;
	/** Across from the title. */
	end?: ReactNode;
	className?: string;
	children: ReactNode;
};

/** A section that can stand beside another one. */
export function Block({ icon: Icon, title, count = 0, end, className, children }: BlockProps) {
	const id = useId();
	return (
		<section
			aria-labelledby={id}
			className={cn('min-w-0 px-(--gutter) py-(--header-space)', className)}
		>
			<div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<h2 className="flex items-center gap-2.5 text-lg font-semibold">
					<Icon size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-muted" />
					<span id={id}>{title}</span>
					{count > 0 && (
						<span className="text-sm font-normal text-muted tabular-nums">{count}</span>
					)}
				</h2>
				{end}
			</div>
			{children}
		</section>
	);
}

/** The full width, with a line under it. */
export const Strip = ({ className, children }: { className?: string; children: ReactNode }) => (
	<div className={cn('relative border-b border-line', className)}>
		{children}
		<EdgeMark />
	</div>
);

/** Two blocks beside each other where there is room. */
export const Pair = ({ children }: { children: ReactNode }) => (
	<Strip
		className={cn(
			'grid grid-cols-[minmax(0,1fr)] [&>section+section]:border-line @max-[58rem]:[&>section+section]:border-t',
			'@min-[58rem]:grid-cols-2 @min-[58rem]:[&>section:first-child]:pr-8 @min-[58rem]:[&>section+section]:border-l @min-[58rem]:[&>section+section]:pl-8'
		)}
	>
		{children}
	</Strip>
);

export const Busy = () => (
	<span aria-busy="true" className="shrink-0">
		<DotMatrixLoader />
	</span>
);

/** One line that says that there is nothing to show, and why that is fine. */
export const Calm = ({
	title,
	note,
	isGood = false
}: {
	title: string;
	note: ReactNode;
	isGood?: boolean;
}) => {
	const Icon = isGood ? CheckCircleIcon : TrayIcon;
	return (
		<div className="flex gap-3">
			<Icon
				size={20}
				aria-hidden="true"
				className={cn('mt-px shrink-0', isGood ? 'text-success' : 'text-muted')}
			/>
			<div className="grid min-w-0 gap-px">
				<p className="font-medium">{title}</p>
				<p className="text-sm text-muted">{note}</p>
			</div>
		</div>
	);
};

const WIDTHS = ['72%', '88%', '61%', '80%', '54%', '76%'];

/** Where lines will be. Their label is said once, for the whole page. */
export const Ghosts = ({ count, className }: { count: number; className?: string }) => (
	<div aria-hidden="true" className="grid gap-3">
		{WIDTHS.slice(0, count).map((width) => (
			<i key={width} style={{ width }} className={cn('h-8 rounded-md bg-subtle', className)} />
		))}
	</div>
);

type Asked = Pick<UseQueryResult, 'dataUpdatedAt' | 'errorUpdatedAt' | 'isFetching'>;

/** Seconds until something is asked for again. 0 while it is. */
function useCountdown({ dataUpdatedAt, errorUpdatedAt, isFetching }: Asked) {
	const now = useNow(true);
	const next = Math.max(dataUpdatedAt, errorUpdatedAt) + RETRY;
	return isFetching ? 0 : Math.min(RETRY / 1000, Math.max(0, Math.ceil((next - now) / 1000)));
}

/** Nothing has to be pressed: it says when it tries again. */
export function Trying({ query }: { query: Asked }) {
	const { overview: text } = useTexts();
	const seconds = useCountdown(query);
	return (
		// Not read out at every second.
		<span aria-live="off" className="text-muted tabular-nums">
			{seconds > 0 ? text.tryingIn(seconds) : text.tryingNow}
		</span>
	);
}

/** One part of the page did not load. The others did. */
export const NotLoaded = ({ children, query }: { children: string; query: Asked }) => (
	<p role="status" className="flex gap-2.5">
		<XCircleIcon size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
		<span>
			{children} <Trying query={query} />
		</span>
	</p>
);

/** Is the page live, and how old is what it shows? */
export function LiveMark({ status, query }: { status: LiveStatus; query: Asked }) {
	const text = useTexts().overview.live;
	const now = useNow(true);
	const seconds = useCountdown(query);
	const age = Math.round((now - query.dataUpdatedAt) / 1000);
	const [icon, name] = {
		live: [
			<BroadcastIcon key="live" size={16} aria-hidden="true" className="text-success" />,
			text.live
		],
		connecting: [
			<span key="connecting" aria-busy="true">
				<DotMatrixLoader />
			</span>,
			text.connecting
		],
		offline: [
			<WifiSlashIcon key="offline" size={16} aria-hidden="true" className="text-warning" />,
			text.offline
		]
	}[status];
	return (
		<>
			<span role="status" className="inline-flex items-center gap-1.5 text-foreground">
				{icon}
				{name}
			</span>
			{status !== 'connecting' && (
				<span className="tabular-nums">
					{status === 'live'
						? age < 2
							? text.justNow
							: text.updated(formatDuration(age, true))
						: seconds > 0
							? text.next(seconds)
							: text.updating}
				</span>
			)}
		</>
	);
}

/** "3 minutes ago", or the moment itself, as Appearance says. */
export function useAge() {
	const { locale } = useTexts();
	const { dates } = usePreferences();
	return (value: string) => formatDate(value, locale, dates);
}

/** A number that is marked for a moment when it changes. */
export function Changing({ children }: { children: string | number }) {
	const [shown, setShown] = useState(children);
	const [changes, setChanges] = useState(0);
	if (children !== shown) {
		setShown(children);
		setChanges(changes + 1);
	}
	return (
		<span key={changes} className={cn(changes > 0 && 'just-changed')}>
			{children}
		</span>
	);
}
