'use client';

import {
	DesktopIcon,
	GearSixIcon,
	KeyIcon,
	MoonIcon,
	SignOutIcon,
	SunIcon
} from '@phosphor-icons/react/ssr';
import * as Menu from '@radix-ui/react-dropdown-menu';
import Link from 'next/link';
import { useState, type ReactElement, type ReactNode } from 'react';
import { DotMatrixLoader } from '@/components/ui/dot-matrix-loader';
import { api } from '@/lib/api';
import { saveLocale, savePreferences, type Preferences } from '@/lib/preferences';
import { useTexts } from '@/lib/texts';
import { usePreferences } from '@/lib/use-preferences';

const ITEM =
	'flex h-9 items-center gap-3 rounded-md px-2.5 outline-none data-highlighted:bg-foreground data-highlighted:text-background pointer-coarse:h-11';

const LANGUAGES = [
	{ value: 'en', name: 'English' },
	{ value: 'fr', name: 'Français' }
];

type AccountMenuProps = {
	email: string;
	side: 'top' | 'bottom';
	/** The button that opens it. */
	children: ReactElement;
};

export function AccountMenu({ email, side, children }: AccountMenuProps) {
	const { locale, shell: text, appearance } = useTexts();
	const { theme } = usePreferences();
	const [signOut, setSignOut] = useState<'idle' | 'busy' | 'failed'>('idle');
	const names = appearance.choices.theme.options;

	const leave = async (event: Event) => {
		// The menu stays open to show what is going on.
		event.preventDefault();
		if (signOut === 'busy') return;
		setSignOut('busy');
		try {
			await api('DELETE', '/session');
			// A full page load, so nothing of this account stays in memory.
			// eslint-disable-next-line @next/next/no-location-assign-relative-destination
			window.location.assign('/signin/');
		} catch {
			setSignOut('failed');
		}
	};

	return (
		<Menu.Root modal={false} onOpenChange={() => setSignOut('idle')}>
			<Menu.Trigger asChild>{children}</Menu.Trigger>
			<Menu.Portal>
				<Menu.Content
					side={side}
					align={side === 'top' ? 'start' : 'end'}
					sideOffset={6}
					collisionPadding={8}
					className="z-40 w-64 rounded-md border border-line bg-subtle p-1"
				>
					<p className="truncate px-2.5 py-2">{email}</p>
					<Divider />
					<Menu.Item asChild>
						<Link href="/settings/" className={ITEM}>
							<GearSixIcon size={16} aria-hidden="true" />
							{text.settings}
						</Link>
					</Menu.Item>
					<Menu.Item asChild>
						<Link href="/settings/#api-key" className={ITEM}>
							<KeyIcon size={16} aria-hidden="true" />
							{text.apiKey}
						</Link>
					</Menu.Item>
					<Divider />
					<Choices
						label={text.theme}
						value={theme}
						onChange={(value) => savePreferences({ theme: value as Preferences['theme'] })}
						options={[
							{ value: 'system', name: names.system, face: <DesktopIcon size={16} /> },
							{ value: 'dark', name: names.dark, face: <MoonIcon size={16} /> },
							{ value: 'light', name: names.light, face: <SunIcon size={16} /> }
						]}
					/>
					<Choices
						label={text.language}
						value={locale}
						onChange={saveLocale}
						options={LANGUAGES.map(({ value, name }) => ({
							value,
							name,
							face: value.toUpperCase()
						}))}
					/>
					<Divider />
					<Menu.Item onSelect={leave} aria-busy={signOut === 'busy'} className={ITEM}>
						{signOut === 'busy' ? (
							<DotMatrixLoader />
						) : (
							<SignOutIcon size={16} aria-hidden="true" />
						)}
						{signOut === 'busy' ? text.signingOut : text.signOut}
					</Menu.Item>
					{signOut === 'failed' && (
						<p role="alert" className="px-2.5 py-2 text-sm text-danger">
							{text.signOutFailed}
						</p>
					)}
				</Menu.Content>
			</Menu.Portal>
		</Menu.Root>
	);
}

const Divider = () => <Menu.Separator className="-mx-1 my-1 border-t border-line" />;

type ChoicesProps = {
	label: string;
	value: string;
	onChange: (value: string) => void;
	options: { value: string; name: string; face: ReactNode }[];
};

/** A few options side by side. Choosing one doesn't close the menu, to see what it does. */
function Choices({ label, value, onChange, options }: ChoicesProps) {
	return (
		<Menu.RadioGroup
			value={value}
			onValueChange={onChange}
			aria-label={label}
			className="flex items-center justify-between py-1 pr-0.5 pl-2.5"
		>
			<span aria-hidden="true">{label}</span>
			<span className="flex gap-0.5 rounded-md bg-background p-0.5">
				{options.map((option) => (
					<Menu.RadioItem
						key={option.value}
						value={option.value}
						aria-label={option.name}
						title={option.name}
						onSelect={(event) => event.preventDefault()}
						className="grid h-7 min-w-9 place-items-center rounded-md px-2 text-muted outline-control hover:text-foreground focus-visible:outline-2 aria-checked:bg-selected aria-checked:text-foreground pointer-coarse:h-11 pointer-coarse:min-w-11"
					>
						{option.face}
					</Menu.RadioItem>
				))}
			</span>
		</Menu.RadioGroup>
	);
}
