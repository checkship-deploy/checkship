import type { CSSProperties } from 'react';

const DOTS = [0, 1, 2].flatMap((row) => [0, 1, 2].map((column) => ({ row, column })));

/** 3 x 3 dots with a diagonal wave, in the current text color. For buttons. */
export function DotMatrixLoader() {
	return (
		<svg
			viewBox="0 0 16 16"
			width={16}
			height={16}
			fill="currentColor"
			aria-hidden="true"
			className="shrink-0"
		>
			{DOTS.map(({ row, column }) => (
				<circle
					key={`${row}${column}`}
					cx={2.5 + column * 5.5}
					cy={2.5 + row * 5.5}
					r={1.9}
					className="dot-wave"
					style={{ '--step': row + column } as CSSProperties}
				/>
			))}
		</svg>
	);
}
