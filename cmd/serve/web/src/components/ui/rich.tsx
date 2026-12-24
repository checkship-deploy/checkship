/** A text with `code` and **strong** parts, as src/lib/texts writes them. */
export const Rich = ({ children }: { children: string }) =>
	children.split(/(`[^`]+`|\*\*.+?\*\*)/).map((part, index) => {
		if (index % 2 === 0) return part;
		return part.startsWith('`') ? (
			<code key={index} className="font-mono text-[0.925em] [overflow-wrap:anywhere]">
				{part.slice(1, -1)}
			</code>
		) : (
			<strong key={index} className="font-semibold [overflow-wrap:anywhere]">
				{part.slice(2, -2)}
			</strong>
		);
	});
