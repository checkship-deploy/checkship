import { cn } from '@/lib/cn';

/**
 * The mark, `size` pixels high: a letter C, and a container that slides out of it.
 * Decorative: put the name next to it or label the link. Its source is assets/brand/logo-mark.svg.
 */
export function Logo({ size, isLoading = false }: { size: number; isLoading?: boolean }) {
	return (
		<svg
			viewBox="0 0 51.3 55.35"
			width={(size * 51.3) / 55.35}
			height={size}
			aria-hidden="true"
			className="shrink-0"
		>
			<g fill="var(--tower-right)">
				<path d="M30.6 55.35L45.9 47.7L45.9 40.2L30.6 47.85Z" />
			</g>
			<g fill="var(--tower-top)">
				<path d="M30.6 47.85L45.9 40.2L25.65 30.07L10.35 37.73Z" />
				<path d="M10.35 37.73L25.65 30.07L22.05 24.27L6.75 31.92Z" />
			</g>
			<path
				fill="var(--lantern-right)"
				className={cn(isLoading && 'lantern-pass-back')}
				d="M36 48.05L51.3 40.4L51.3 24.4L36 32.05Z"
			/>
			<path fill="var(--lantern-top)" d="M36 32.05L51.3 24.4L26.55 12.02L11.25 19.67Z" />
			<path
				fill="var(--lantern-left)"
				className={cn(isLoading && 'lantern-pass')}
				d="M11.25 35.67L36 48.05L36 32.05L11.25 19.67Z"
			/>
			<g fill="var(--tower-right)">
				<path d="M6.75 31.92L22.05 24.27L22.05 11.27L6.75 18.92Z" />
				<path d="M30.6 26.85L45.9 19.2L45.9 11.7L30.6 19.35Z" />
			</g>
			<path fill="var(--tower-top)" d="M30.6 19.35L45.9 11.7L22.5 0L7.2 7.65Z" />
			<path
				fill="var(--tower-left)"
				d="M7.2 43.65L30.6 55.35L30.6 47.85L10.35 37.73L6.75 31.92L6.75 18.92L10.35 16.73L30.6 26.85L30.6 19.35L7.2 7.65L0 12.05L0 32.05Z"
			/>
		</svg>
	);
}
