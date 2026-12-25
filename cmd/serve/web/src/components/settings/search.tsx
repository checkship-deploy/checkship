'use client';

import { createContext, use } from 'react';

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
