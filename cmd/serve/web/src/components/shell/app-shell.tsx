'use client';

import {
	BookOpenIcon,
	CaretUpDownIcon,
	ListIcon,
	SidebarSimpleIcon,
	XIcon
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Logo } from '@/components/brand/logo';
import { Cross } from '@/components/layout/cross';
import { IconButton } from '@/components/ui/icon-button';
import { Tooltip } from '@/components/ui/tooltip';
import { cn } from '@/lib/cn';
import { DOCS } from '@/lib/links';
import { savePreferences } from '@/lib/preferences';
import { useProfile } from '@/lib/queries';
import { useTexts } from '@/lib/texts';
import { usePreferences } from '@/lib/use-preferences';
import { AccountMenu } from './account-menu';
import { NAV_ITEM, Navigation } from './navigation';

/** The sidebar and the header around every page. Phones get the navigation from a menu button. */
export function AppShell({ crumb, children }: { crumb: ReactNode; children: ReactNode }) {
	const text = useTexts().shell;
	const isCollapsed = usePreferences().sidebar === 'collapsed';
	const path = usePathname();
	/** The page where the menu was opened. Another page closes it. */
	const [menuPath, setMenuPath] = useState<string | null>(null);
	const isMenuOpen = menuPath === path;
	const { data: profile } = useProfile();
	const email = profile?.email ?? '';
	const initial = (
		<b
			aria-hidden="true"
			className="grid size-7 shrink-0 place-items-center rounded-md bg-selected text-sm font-medium text-foreground"
		>
			{email.charAt(0).toUpperCase()}
		</b>
	);

	return (
		// Clipped: the marks on the last line would make the page a little longer than its sidebar.
		<div
			data-shell
			className="min-h-svh overflow-y-clip transition-[grid-template-columns] duration-200 ease-out md:grid md:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]"
		>
			<div className="sticky top-0 z-10 flex h-dvh flex-col border-r border-line bg-sidebar max-md:hidden">
				<div className="relative flex h-14 shrink-0 items-center border-b border-line px-4 text-md font-semibold">
					<Link href="/" className="flex min-h-11 items-center gap-2.5 rounded-md">
						<Logo size={28} />
						<span className={cn(isCollapsed && 'sr-only')}>checkship</span>
					</Link>
					<Cross className="-right-[7px] -bottom-[7px]" />
				</div>
				<Navigation isCollapsed={isCollapsed} className="flex-1 content-start overflow-y-auto" />
				<div className="grid gap-1 px-2.5 py-3">
					<Tooltip label={text.documentation} side="right" isEnabled={isCollapsed}>
						<a
							href={`${DOCS}/guide/quickstart.html`}
							target="_blank"
							rel="noopener"
							className={NAV_ITEM}
						>
							<BookOpenIcon size={20} weight="duotone" aria-hidden="true" className="shrink-0" />
							<span className={cn(isCollapsed && 'sr-only')}>{text.documentation}</span>
						</a>
					</Tooltip>
					<AccountMenu email={email} side="top">
						<button
							type="button"
							aria-label={text.accountMenu(email)}
							title={isCollapsed ? email : undefined}
							className={cn(NAV_ITEM, 'text-left data-[state=open]:bg-subtle')}
						>
							<span className="-ml-1">{initial}</span>
							{!isCollapsed && (
								<>
									<span className="min-w-0 flex-1 truncate text-foreground">{email}</span>
									<CaretUpDownIcon size={16} aria-hidden="true" className="shrink-0" />
								</>
							)}
						</button>
					</AccountMenu>
				</div>
			</div>

			<div className="flex min-h-svh min-w-0 flex-col">
				<div className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4 font-medium md:px-8">
					<IconButton
						label={isMenuOpen ? text.closeMenu : text.openMenu}
						icon={
							isMenuOpen ? (
								<XIcon size={20} aria-hidden="true" />
							) : (
								<ListIcon size={20} aria-hidden="true" />
							)
						}
						aria-expanded={isMenuOpen}
						aria-controls="phone-navigation"
						onClick={() => setMenuPath(isMenuOpen ? null : path)}
						className="-ml-3 size-11 text-foreground hover:bg-subtle md:hidden"
					/>
					<IconButton
						label={isCollapsed ? text.expand : text.collapse}
						icon={<SidebarSimpleIcon size={20} aria-hidden="true" />}
						onClick={() => savePreferences({ sidebar: isCollapsed ? 'expanded' : 'collapsed' })}
						className="-ml-2.5 hover:bg-subtle max-md:hidden"
					/>
					<span className="min-w-0 flex-1 truncate">{crumb}</span>
					<AccountMenu email={email} side="bottom">
						<button
							type="button"
							aria-label={text.accountMenu(email)}
							className="-mr-2 grid size-11 place-items-center rounded-md md:hidden"
						>
							{initial}
						</button>
					</AccountMenu>
				</div>
				{isMenuOpen && (
					<Navigation id="phone-navigation" className="border-b border-line md:hidden" />
				)}
				<main className="@container flex flex-1 flex-col">{children}</main>
			</div>
		</div>
	);
}
