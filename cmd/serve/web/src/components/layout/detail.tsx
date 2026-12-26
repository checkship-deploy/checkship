'use client';

import type { Icon } from '@phosphor-icons/react';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Fold } from '@/components/ui/fold';
import { cn } from '@/lib/cn';
import { Cross } from './cross';
import { EdgeMark } from './page-header';

// The parts of a page beside a list. Their lines start at the line of the list.

type DetailHeaderProps = {
	title: string;
	/** The page around it already has a title. */
	isNested?: boolean;
	/** Before the title. */
	mark?: ReactNode;
	children?: ReactNode;
	actions?: ReactNode;
	drawing?: ReactNode;
};

export const DetailHeader = ({
	title,
	isNested,
	mark,
	children,
	actions,
	drawing
}: DetailHeaderProps) => {
	const Title = isNested ? 'h2' : 'h1';
	return (
		<header
			className={cn(
				'relative border-b border-line px-(--gutter) py-(--header-space)',
				drawing &&
					'flex flex-col py-4 @min-[40rem]:flex-row @min-[40rem]:items-center @min-[40rem]:justify-between @min-[40rem]:gap-6'
			)}
		>
			<div className="min-w-0">
				<div className="flex items-center gap-3.5">
					{mark}
					<Title className="min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">
						{title}
					</Title>
				</div>
				{children && <div className="mt-1.5 text-muted">{children}</div>}
				{actions && (
					<div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">{actions}</div>
				)}
			</div>
			{drawing && (
				<div className="w-52 shrink-0 self-center @min-[40rem]:-my-2 @min-[40rem]:w-60">
					{drawing}
				</div>
			)}
			<EdgeMark />
		</header>
	);
};

type DetailSectionProps = {
	/** For a link to it. */
	id?: string;
	icon?: Icon;
	/** Without a title it needs a label. */
	title?: string;
	label?: string;
	/** Across from the title. */
	end?: ReactNode;
	children: ReactNode;
};

export const DetailSection = ({
	id,
	icon: Icon,
	title,
	label,
	end,
	children
}: DetailSectionProps) => (
	<section
		id={id}
		aria-label={title ?? label}
		className="relative border-b border-line px-(--gutter) py-(--header-space)"
	>
		{title && (
			<div className="mb-4 flex min-h-9 flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<h2 className="flex items-center gap-2.5 text-lg font-semibold">
					{Icon && <Icon size={20} weight="duotone" aria-hidden="true" className="text-muted" />}
					{title}
				</h2>
				{end}
			</div>
		)}
		{children}
		<EdgeMark />
	</section>
);

/** A section that stays closed until someone wants it. */
export function FoldSection({ title, children }: { title: string; children: ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);
	return (
		<div className="relative border-b border-line px-(--gutter) py-3">
			<Fold title={title} isOpen={isOpen} onToggle={setIsOpen} className="[&[open]]:pb-4">
				{children}
			</Fold>
			<EdgeMark />
		</div>
	);
}

/**
 * One line that needs attention, with what to do about it. Its quiet buttons stand out from its
 * background. A primary button already does.
 */
export const Alert = ({ children }: { children: ReactNode }) => (
	<div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line bg-subtle px-(--gutter) py-4 [&_.control-edge]:bg-selected [&_.control-edge:hover]:border-control">
		{children}
		<EdgeMark />
	</div>
);

export type NumberCell = { value: ReactNode; label: string; note?: ReactNode };

/** Up to four numbers beside each other, two on phones. */
export const Numbers = ({ cells }: { cells: NumberCell[] }) => (
	<dl
		className={cn(
			'relative grid grid-cols-2 border-b border-line',
			'@min-[40rem]:auto-cols-fr @min-[40rem]:grid-flow-col @min-[40rem]:grid-cols-none'
		)}
	>
		{cells.map(({ value, label, note }) => (
			<div
				key={label}
				className={cn(
					'flex flex-col border-line p-4 @min-[40rem]:px-6 @min-[40rem]:py-5',
					'@max-[40rem]:odd:pl-(--gutter) @max-[40rem]:even:border-l @max-[40rem]:[&:nth-child(n+3)]:border-t',
					'@max-[40rem]:last:odd:col-span-2',
					'@min-[40rem]:not-first:border-l @min-[40rem]:first:pl-(--gutter)'
				)}
			>
				{/* The number is first for the eyes, its name is first for screen readers. */}
				<dt className="order-2">{label}</dt>
				<dd className="order-1 text-2xl leading-snug font-semibold tracking-tight whitespace-nowrap tabular-nums">
					{value}
				</dd>
				{note && <dd className="order-3 text-sm text-muted">{note}</dd>}
			</div>
		))}
		<EdgeMark />
	</dl>
);

type TabsProps = {
	label: string;
	tabs: {
		href: string;
		icon: Icon;
		label: string;
		count?: number;
		/** Something is wrong there. */
		mark?: ReactNode;
		isCurrent: boolean;
	}[];
};

/** The pages of one thing. Where they don't fit they scroll, with the open one in view. */
export function Tabs({ label, tabs }: TabsProps) {
	const nav = useRef<HTMLElement>(null);
	const current = tabs.find(({ isCurrent }) => isCurrent)?.href;
	// A number that comes later makes its tab wider.
	const widths = tabs.map(({ label, count }) => label + (count ?? '')).join();
	useEffect(() => {
		const tab = nav.current?.querySelector<HTMLElement>('[aria-current]');
		if (!nav.current || !tab) return;
		nav.current.scrollLeft = tab.offsetLeft - (nav.current.clientWidth - tab.clientWidth) / 2;
	}, [current, widths]);

	return (
		<div className="relative border-b border-line">
			<nav
				ref={nav}
				aria-label={label}
				className="relative -mb-px flex gap-6 overflow-x-auto px-(--gutter) [scrollbar-width:none]"
			>
				{tabs.map(({ href, icon: Icon, label, count, mark, isCurrent }) => (
					<Link
						key={href}
						href={href}
						aria-current={isCurrent ? 'page' : undefined}
						className={cn(
							'flex h-12 shrink-0 items-center gap-2 border-b-2 -outline-offset-2 transition-colors',
							isCurrent
								? 'border-foreground font-medium text-foreground'
								: 'border-transparent text-muted hover:text-foreground'
						)}
					>
						<Icon size={18} weight="duotone" aria-hidden="true" />
						{label}
						{count ? <span className="font-normal text-muted tabular-nums">{count}</span> : null}
						{mark}
					</Link>
				))}
			</nav>
			<EdgeMark />
		</div>
	);
}

/** While what was chosen loads. */
export const DetailLoader = () => (
	<div aria-hidden="true">
		<div className="relative grid gap-3 border-b border-line px-(--gutter) py-(--header-space)">
			<i className="h-5 w-48 max-w-full rounded-md bg-selected" />
			<i className="h-2.5 w-72 max-w-full rounded-md bg-selected" />
			<EdgeMark />
		</div>
		<div className="relative grid grid-cols-2 gap-6 border-b border-line px-(--gutter) py-5 @min-[40rem]:grid-cols-4">
			{[1, 2, 3, 4].map((cell) => (
				<div key={cell} className="grid gap-3">
					<i className="h-5 w-12 rounded-md bg-selected" />
					<i className="h-2.5 w-20 rounded-md bg-selected" />
				</div>
			))}
			<EdgeMark />
		</div>
	</div>
);

type HalvesProps = { children: ReactNode; aside: ReactNode; asideLabel?: string };

/** A form, and beside it something that helps to fill it in. */
export const Halves = ({ children, aside, asideLabel }: HalvesProps) => (
	<div className="relative grid border-b border-line @min-[40rem]:grid-cols-[minmax(0,1fr)_17rem]">
		<div className="min-w-0 px-(--gutter) py-(--header-space)">{children}</div>
		<aside
			aria-label={asideLabel}
			className="relative border-line px-(--gutter) py-(--header-space) @max-[40rem]:border-t @min-[40rem]:border-l @min-[40rem]:px-6"
		>
			{aside}
			<Cross className="-bottom-[7px] -left-[7px] @max-[40rem]:hidden" />
			<Cross className="-top-[7px] -left-[7px] @max-[40rem]:hidden" />
		</aside>
		<EdgeMark />
	</div>
);
