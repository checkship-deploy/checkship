/** A text with the words someone looks for marked in it. */
export function Marked({ words, children: text }: { words: string[]; children: string }) {
	if (words.length === 0) return text;
	const pattern = words.map((word) => word.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')).join('|');
	return text.split(new RegExp(`(${pattern})`, 'gi')).map((part, index) =>
		index % 2 === 0 ? (
			part
		) : (
			<mark key={index} className="bg-found text-inherit">
				{part}
			</mark>
		)
	);
}

/** The words of a search that have to be there: one after a dash hides lines instead. */
export const wantedWords = (query: string) =>
	query
		.trim()
		.split(/\s+/)
		.filter((word) => word && !word.startsWith('-'));
