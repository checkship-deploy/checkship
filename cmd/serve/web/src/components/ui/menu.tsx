'use client';

import type { Icon } from '@phosphor-icons/react';
import { DotsThreeIcon } from '@phosphor-icons/react/ssr';
import * as Radix from '@radix-ui/react-dropdown-menu';
import Link from 'next/link';
import { Fragment, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';

export type MenuItem = {
	icon: Icon;
	label: string;
	/** A second line. */
	note?: string;
	isDanger?: boolean;
} & (
	| { href: string; onSelect?: undefined }
	| {
			href?: undefined;
			/** Runs once the menu is gone, so it can move the focus. */
			onSelect: () => void;
	  }
);

type MenuProps = {
	label: string;
	/** Groups have a line between them. */
	groups: (MenuItem | false | undefined)[][];
	/** For items with a second line, or long names. */
	isWide?: boolean;
	align?: 'start' | 'end';
	children: ReactNode;
};

const ITEM =
	'flex min-h-9 w-full items-center gap-3 rounded-md px-2.5 py-1.5 text-left outline-none data-highlighted:bg-foreground data-highlighted:text-background pointer-coarse:min-h-11';

/** Things to do, behind one button. */
export function Menu({ label, groups, isWide = false, align = 'end', children }: MenuProps) {
	const shown = groups
		.map((group) => group.filter((item): item is MenuItem => Boolean(item)))
		.filter((group) => group.length > 0);
	// What was chosen decides where the focus goes. Otherwise it returns to the button.
	const chosen = useRef<() => void>(undefined);

	return (
		<Radix.Root modal={false}>
			<Radix.Trigger asChild>{children}</Radix.Trigger>
			<Radix.Portal>
				<Radix.Content
					aria-label={label}
					align={align}
					sideOffset={4}
					collisionPadding={16}
					onCloseAutoFocus={(event) => {
						const run = chosen.current;
						if (!run) return;
						chosen.current = undefined;
						event.preventDefault();
						run();
					}}
					className={cn(
						'z-40 max-w-[calc(100vw-2rem)] rounded-md border border-line bg-subtle p-1',
						isWide ? 'w-76' : 'w-64'
					)}
				>
					{shown.map((group, index) => (
						<Fragment key={index}>
							{index > 0 && <Radix.Separator className="-mx-1 my-1 h-px bg-line" />}
							{group.map(({ icon: ItemIcon, label, note, isDanger, href, onSelect }) => {
								const content = (
									<>
										<ItemIcon size={16} aria-hidden="true" className="shrink-0" />
										<span className="min-w-0">
											{label}
											{note && <small className="block text-sm opacity-80">{note}</small>}
										</span>
									</>
								);
								return href !== undefined ? (
									<Radix.Item key={label} asChild>
										<Link href={href} className={ITEM}>
											{content}
										</Link>
									</Radix.Item>
								) : (
									<Radix.Item
										key={label}
										onSelect={() => {
											chosen.current = onSelect;
										}}
										className={cn(ITEM, 'cursor-default', isDanger && 'text-danger')}
									>
										{content}
									</Radix.Item>
								);
							})}
						</Fragment>
					))}
				</Radix.Content>
			</Radix.Portal>
		</Radix.Root>
	);
}

/** The three dots at the end of a row. */
export function RowMenu({ of, groups }: { of: string; groups: MenuProps['groups'] }) {
	const { actionsFor } = useTexts().common;
	return (
		<Menu label={of} groups={groups}>
			<button
				type="button"
				aria-label={actionsFor(of)}
				className="grid size-9 shrink-0 place-items-center rounded-md text-muted transition-colors hover:bg-selected hover:text-foreground data-[state=open]:bg-selected data-[state=open]:text-foreground pointer-coarse:size-11"
			>
				<DotsThreeIcon size={20} weight="bold" aria-hidden="true" />
			</button>
		</Menu>
	);
}
