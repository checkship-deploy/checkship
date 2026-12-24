import type { Icon } from '@phosphor-icons/react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Cross } from './cross';
import { EdgeMark } from './page-header';

// The parts of a page beside a list. Their lines start at the line of the list.

type DetailHeaderProps = {
	title: string;
	/** Before the title. */
	mark?: ReactNode;
	children?: ReactNode;
	actions?: ReactNode;
	drawing?: ReactNode;
};

export const DetailHeader = ({ title, mark, children, actions, drawing }: DetailHeaderProps) => (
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
				<h1 className="min-w-0 text-2xl font-semibold tracking-tight [overflow-wrap:anywhere]">
					{title}
				</h1>
			</div>
			{children && <div className="mt-1.5 text-muted">{children}</div>}
			{actions && <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">{actions}</div>}
		</div>
		{drawing && (
			<div className="w-52 shrink-0 self-center @min-[40rem]:-my-2 @min-[40rem]:w-60">
				{drawing}
			</div>
		)}
		<EdgeMark />
	</header>
);

type DetailSectionProps = {
	icon?: Icon;
	/** Without a title it needs a label. */
	title?: string;
	label?: string;
	/** Across from the title. */
	end?: ReactNode;
	children: ReactNode;
};

export const DetailSection = ({ icon: Icon, title, label, end, children }: DetailSectionProps) => (
	<section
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

/** One line that needs attention, with what to do about it. */
export const Alert = ({ children }: { children: ReactNode }) => (
	<div className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line bg-subtle px-(--gutter) py-4 [&_:is(a,button)]:bg-selected [&_:is(a,button):hover]:border-control">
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
	tabs: { href: string; icon: Icon; label: string; isCurrent: boolean }[];
};

export const Tabs = ({ label, tabs }: TabsProps) => (
	<nav aria-label={label} className="relative flex gap-6 border-b border-line px-(--gutter)">
		{tabs.map(({ href, icon: Icon, label, isCurrent }) => (
			<Link
				key={href}
				href={href}
				aria-current={isCurrent ? 'page' : undefined}
				className={cn(
					'-mb-px flex h-12 items-center gap-2 border-b-2 transition-colors',
					isCurrent
						? 'border-foreground font-medium text-foreground'
						: 'border-transparent text-muted hover:text-foreground'
				)}
			>
				<Icon size={18} weight="duotone" aria-hidden="true" />
				{label}
			</Link>
		))}
		<EdgeMark />
	</nav>
);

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
