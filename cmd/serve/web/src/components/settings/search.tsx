'use client';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import { createContext, use, useEffect, useRef } from 'react';
import { useTexts } from '@/lib/texts';

/** What is searched for, without spaces around it. */
export const SearchContext = createContext('');

export const isFound = (text: string, query: string) =>
	text.toLowerCase().includes(query.toLowerCase());

/** The text, with what was searched for marked in it. */
export function Found({ children: text }: { children: string }) {
	const query = use(SearchContext);
	const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
	if (at < 0) return text;
	return (
		<>
			{text.slice(0, at)}
			<mark className="bg-found text-inherit">{text.slice(at, at + query.length)}</mark>
			{text.slice(at + query.length)}
		</>
	);
}

export function SearchField({
	value,
	onChange
}: {
	value: string;
	onChange: (value: string) => void;
}) {
	const text = useTexts().settings;
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const focus = (event: KeyboardEvent) => {
			const target = event.target as HTMLElement;
			const isTyping = target.closest('input:not([type=radio]), textarea, [role=menu]');
			if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || isTyping) return;
			event.preventDefault();
			input.current?.focus();
		};
		document.addEventListener('keydown', focus);
		return () => document.removeEventListener('keydown', focus);
	}, []);

	return (
		<div className="relative w-full md:w-80">
			<MagnifyingGlassIcon
				size={16}
				aria-hidden="true"
				className="pointer-events-none absolute top-3.5 left-3 text-muted"
			/>
			<input
				ref={input}
				type="text"
				autoComplete="off"
				aria-label={text.search}
				aria-keyshortcuts="/"
				placeholder={text.search}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				onKeyDown={(event) => event.key === 'Escape' && onChange('')}
				className="control-edge peer block h-11 w-full rounded-md border border-transparent bg-subtle px-9 outline-none transition-colors placeholder:text-muted focus:border-control pointer-coarse:text-lg"
			/>
			<kbd
				aria-hidden="true"
				className="pointer-events-none absolute top-3 right-3 rounded-md border border-line px-1.5 font-mono text-xs text-muted peer-focus:hidden peer-not-placeholder-shown:hidden pointer-coarse:hidden"
			>
				/
			</kbd>
		</div>
	);
}
