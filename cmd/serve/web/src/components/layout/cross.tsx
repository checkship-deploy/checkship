import { cn } from '@/lib/cn';

/**
 * The + where two guide lines cross. Its center pixel covers the crossing, so place it
 * 6px before the vertical line and 6px above the horizontal one.
 */
export function Cross({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 13 13"
			width={13}
			height={13}
			shapeRendering="crispEdges"
			aria-hidden="true"
			className={cn('guide-mark pointer-events-none absolute z-20 text-control', className)}
		>
			<path fill="currentColor" d="M6 0h1v13H6zM0 6h13v1H0z" />
		</svg>
	);
}
