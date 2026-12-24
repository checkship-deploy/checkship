'use client';

import { ArrowLeftIcon, PlusIcon } from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useState, type KeyboardEvent, type ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/button-link';
import { Saved } from '@/components/ui/saved';
import { Tile } from '@/components/ui/path';
import { cn } from '@/lib/cn';
import { Cross } from './cross';
import { EdgeMark } from './page-header';

type Note = { text: string; at: string };
const NoteContext = createContext<((text: string, at?: string) => void) | null>(null);

/** Says what was done, above the page it was done on or, with `at`, the page that opens next. */
export const useNote = () => useContext(NoteContext) ?? (() => {});

/** The place of those notes. Inside another one it leaves them to that one. */
export function Noted({ children }: { children: ReactNode }) {
	const path = usePathname();
	const isInside = useContext(NoteContext) !== null;
	const [note, setNote] = useState<Note | null>(null);
	const [lastPath, setLastPath] = useState(path);
	if (path !== lastPath) {
		setLastPath(path);
		if (note?.at !== path) setNote(null);
	}
	if (isInside) return children;
	return (
		<>
			{note && (
				<div className="sticky top-0 z-30 border-b border-line bg-background px-(--gutter) py-3.5">
					<Saved>{note.text}</Saved>
					<EdgeMark />
				</div>
			)}
			<NoteContext value={(text, at = path) => setNote(text ? { text, at } : null)}>
				{children}
			</NoteContext>
		</>
	);
}

type PanesProps = {
	title: string;
	/** Next to the title of the list. */
	action: ReactNode;
	/** Stays in view above the list. */
	search?: ReactNode;
	list: ReactNode;
	/** Someone chose something in the list: where there is no room for both, the list goes. */
	isDeep: boolean;
	/** A link to the list, where it isn't beside what was chosen. */
	back?: { href: string; label: string };
	children: ReactNode;
};

/** A list, and beside it what was chosen in it. Phones show one or the other. */
export function Panes({ title, action, search, list, isDeep, back, children }: PanesProps) {
	return (
		<div
			className={cn(
				'grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr]',
				'@min-[58rem]:grid-cols-[19rem_minmax(0,1fr)] @min-[58rem]:grid-rows-1'
			)}
		>
			<section
				aria-label={title}
				className={cn(
					'relative flex min-h-0 flex-col [--gutter:1rem] md:[--gutter:1.25rem]',
					// In front of the sidebar, for the marks on its line.
					'@min-[58rem]:sticky @min-[58rem]:top-0 @min-[58rem]:z-20 @min-[58rem]:max-h-dvh @min-[58rem]:border-r @min-[58rem]:border-line',
					isDeep ? '@max-[58rem]:hidden' : '@max-[58rem]:[&_a[aria-current]]:hidden'
				)}
			>
				<div className="relative flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-line pr-4 pl-(--gutter)">
					<h2 className="text-lg font-semibold">{title}</h2>
					{action}
					<EdgeMark />
				</div>
				<Cross className="-top-[7px] -right-[7px] @max-[58rem]:hidden" />
				{search}
				<div
					onKeyDown={moveBetweenRows}
					className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:thin]"
				>
					{list}
				</div>
			</section>
			<div className="min-w-0">
				{isDeep && back && (
					<div className="border-b border-line px-(--gutter) @min-[58rem]:hidden">
						<Link
							href={back.href}
							className="inline-flex min-h-11 items-center gap-2 text-muted hover:text-foreground"
						>
							<ArrowLeftIcon size={16} aria-hidden="true" />
							{back.label}
						</Link>
					</div>
				)}
				<div className="@container relative flex flex-col">
					<Noted>{children}</Noted>
				</div>
			</div>
		</div>
	);
}

function moveBetweenRows(event: KeyboardEvent<HTMLElement>) {
	const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
	const rows = [...event.currentTarget.querySelectorAll('a')];
	const index = rows.indexOf(event.target as HTMLAnchorElement);
	if (!step || index < 0) return;
	event.preventDefault();
	rows.at((index + step) % rows.length)?.focus();
}

type ListRowProps = {
	href: string;
	icon: ReactNode;
	title: ReactNode;
	note: ReactNode;
	end?: ReactNode;
};

export function ListRow({ href, icon, title, note, end }: ListRowProps) {
	const isCurrent = usePathname().startsWith(href);
	return <Row {...{ href, icon, title, note, end, isCurrent }} />;
}

/** The first row: everything at once. */
export function AllRow(props: ListRowProps) {
	return <Row {...props} isCurrent={usePathname() === props.href} />;
}

const Row = ({
	href,
	icon,
	title,
	note,
	end,
	isCurrent
}: ListRowProps & { isCurrent: boolean }) => (
	<Link
		href={href}
		aria-current={isCurrent ? 'page' : undefined}
		className={cn(
			'group relative flex min-h-16 items-center gap-3 border-b border-line px-(--gutter) py-2 -outline-offset-2 transition-colors hover:bg-subtle',
			isCurrent &&
				'bg-subtle before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-foreground'
		)}
	>
		<Tile className={cn('group-hover:bg-selected', isCurrent && 'bg-selected')}>{icon}</Tile>
		<span className="grid min-w-0 flex-1 gap-px">
			<span className={cn('truncate', isCurrent && 'font-semibold')}>{title}</span>
			<span className="truncate text-sm text-muted">{note}</span>
		</span>
		{end}
	</Link>
);

/** Opens the page that adds one to the list. */
export function AddLink({ href, label }: { href: string; label: string }) {
	return (
		<ButtonLink
			href={href}
			size="compact"
			aria-current={usePathname() === href ? 'page' : undefined}
			icon={<PlusIcon size={16} aria-hidden="true" />}
		>
			{label}
		</ButtonLink>
	);
}

/** While the list loads. */
export const ListLoader = ({ label }: { label: string }) => (
	<div role="status">
		<span className="sr-only">{label}</span>
		{[60, 45, 70, 52].map((width) => (
			<div
				key={width}
				className="flex min-h-16 items-center gap-3 border-b border-line px-(--gutter)"
			>
				<Tile />
				<span className="grid flex-1 gap-2">
					<i className="h-2.5 rounded-md bg-selected" style={{ width: `${width}%` }} />
					<i className="h-2 rounded-md bg-selected" style={{ width: `${width * 0.8}%` }} />
				</span>
			</div>
		))}
	</div>
);
