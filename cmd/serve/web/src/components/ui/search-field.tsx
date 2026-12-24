'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import { useEffect, useRef } from 'react';
import { cn } from '@/lib/cn';

type SearchFieldProps = {
	label: string;
	placeholder?: string;
	value: string;
	onChange: (value: string) => void;
	/** The key / is for the most important one of the page. */
	hasShortcut?: boolean;
	className?: string;
};

/** The key / puts the focus in it from anywhere on the page. */
export function SearchField({
	label,
	placeholder = label,
	value,
	onChange,
	hasShortcut = true,
	className
}: SearchFieldProps) {
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		if (!hasShortcut) return;
		const focus = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement;
			const isTyping = target.closest('input:not([type=radio]), textarea, select, [role=menu]');
			if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || isTyping) return;
			event.preventDefault();
			input.current?.focus();
		};
		document.addEventListener('keydown', focus);
		return () => document.removeEventListener('keydown', focus);
	}, [hasShortcut]);

	return (
		<div className={cn('relative w-full', className)}>
			<MagnifyingGlassIcon
				size={16}
				aria-hidden="true"
				className="pointer-events-none absolute top-3.5 left-3 text-muted"
			/>
			<input
				ref={input}
				type="text"
				autoComplete="off"
				aria-label={label}
				aria-keyshortcuts={hasShortcut ? '/' : undefined}
				placeholder={placeholder}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				onKeyDown={(event) => event.key === 'Escape' && onChange('')}
				className="control-edge peer block h-11 w-full rounded-md border border-transparent bg-subtle px-9 outline-none transition-colors placeholder:text-muted focus:border-control pointer-coarse:text-lg"
			/>
			{hasShortcut && (
				<kbd
					aria-hidden="true"
					className="pointer-events-none absolute top-3 right-3 rounded-md border border-line px-1.5 font-mono text-xs text-muted peer-focus:hidden peer-not-placeholder-shown:hidden pointer-coarse:hidden"
				>
					/
				</kbd>
			)}
		</div>
	);
}
