'use client';

import { ArrowSquareOutIcon, EyeIcon, EyeSlashIcon } from '@phosphor-icons/react/ssr';
import { useRef, useState, type ReactNode } from 'react';
import { bareUrl } from '@/lib/app-state';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';
import { CopyButton } from './copy-button';
import { IconButton } from './icon-button';

/** An address that opens in a new tab. */
export function Site({ url, className }: { url: string; className?: string }) {
	const { newTab } = useTexts().common;
	return (
		<a
			href={url}
			target="_blank"
			rel="noopener"
			className={cn(
				'inline-flex max-w-full items-center gap-1.5 underline-offset-4 hover:underline pointer-coarse:min-h-11',
				className
			)}
		>
			<span className="min-w-0 [overflow-wrap:anywhere]">{bareUrl(url)}</span>
			<ArrowSquareOutIcon size={14} aria-hidden="true" className="shrink-0 text-muted" />
			<span className="sr-only">{newTab}</span>
		</a>
	);
}

/** A short text in code, with a button that copies it. `name` says what it is. */
export function Copyable({ name, value }: { name: string; value: string }) {
	const { copyThis } = useTexts().common;
	const source = useRef<HTMLElement>(null);
	return (
		<span className="inline-flex max-w-full min-w-0 items-center gap-1 align-middle">
			<code ref={source} className="min-w-0 font-mono text-sm [overflow-wrap:anywhere]">
				{value}
			</code>
			<span className="-my-1.5 shrink-0">
				<CopyButton label={copyThis(name)} value={value} source={source} />
			</span>
		</span>
	);
}

type KeyValueProps = {
	name: string;
	value: string;
	/** Dots until someone wants to read it. */
	isSecret?: boolean;
	/** Before the button that copies. */
	more?: ReactNode;
};

/** Something to sign in or to connect with, inside a <dl>. */
export function KeyValue({ name, value, isSecret = false, more }: KeyValueProps) {
	const { common, actions } = useTexts();
	const [isShown, setIsShown] = useState(false);
	const source = useRef<HTMLElement>(null);
	return (
		<KeyRow name={name}>
			<span className="control-edge flex min-h-11 min-w-0 items-center gap-1 rounded-md border border-transparent bg-subtle py-1 pr-1 pl-3 pointer-coarse:py-0 pointer-coarse:pr-0">
				<code
					ref={source}
					className={cn(
						'min-w-0 flex-1 font-mono text-sm',
						isSecret && !isShown ? 'truncate' : '[overflow-wrap:anywhere]'
					)}
				>
					{isSecret && !isShown ? '••••••••••••' : value}
				</code>
				{isSecret && (
					<IconButton
						label={actions.showField(name)}
						tooltip={isShown ? actions.hide : actions.show}
						aria-pressed={isShown}
						icon={
							isShown ? (
								<EyeSlashIcon size={16} aria-hidden="true" />
							) : (
								<EyeIcon size={16} aria-hidden="true" />
							)
						}
						onClick={() => setIsShown(!isShown)}
					/>
				)}
				{more}
				<CopyButton label={common.copyThis(name)} value={value} source={source} />
			</span>
		</KeyRow>
	);
}

/** The name on the left and the value beside it, or below it where there is no room. */
export const KeyRow = ({ name, children }: { name: string; children: ReactNode }) => (
	<div className="grid items-center gap-x-6 gap-y-1 @min-[40rem]:grid-cols-[11rem_minmax(0,1fr)]">
		<dt className="text-muted">{name}</dt>
		<dd className="min-w-0">{children}</dd>
	</div>
);

export const KeyValues = ({ children }: { children: ReactNode }) => (
	<dl className="grid max-w-3xl gap-3">{children}</dl>
);
