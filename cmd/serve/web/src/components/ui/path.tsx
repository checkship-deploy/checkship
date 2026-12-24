import { XCircleIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';
import { DotMatrixLoader } from './dot-matrix-loader';

export type Step = {
	icon: ReactNode;
	title: ReactNode;
	note?: ReactNode;
	/** The way to this step: it stops here, it is being made, or it can't be reached. */
	way?: 'broken' | 'busy' | 'unreachable';
};

export const Tile = ({ children, className }: { children?: ReactNode; className?: string }) => (
	<span
		className={cn(
			'grid size-9 shrink-0 place-items-center rounded-md bg-subtle text-foreground',
			className
		)}
	>
		{children}
	</span>
);

/** The way from one thing to the next. From left to right, or down where there is no room. */
export function Path({ label, steps }: { label: string; steps: Step[] }) {
	const { brokenHere } = useTexts().common;
	return (
		<ol
			aria-label={label}
			className="grid gap-4 @min-[40rem]:auto-cols-fr @min-[40rem]:grid-flow-col @min-[40rem]:gap-0"
		>
			{steps.map(({ icon, title, note, way }, index) => (
				<li
					key={index}
					className="relative grid min-h-9 grid-cols-[2.25rem_minmax(0,1fr)] content-center items-center gap-x-3.5 @min-[40rem]:block @min-[40rem]:pr-4"
				>
					{index > 0 && (
						<span
							className={cn(
								'absolute border-control',
								'bottom-full left-4.5 h-4 border-l',
								'@min-[40rem]:top-4.5 @min-[40rem]:right-full @min-[40rem]:bottom-auto @min-[40rem]:left-auto @min-[40rem]:mr-2 @min-[40rem]:h-0 @min-[40rem]:w-[calc(100%-3.25rem)] @min-[40rem]:border-t @min-[40rem]:border-l-0',
								(way === 'broken' || way === 'unreachable') && 'border-dashed',
								way === 'broken' && 'border-danger'
							)}
						>
							{(way === 'broken' || way === 'busy') && (
								<span className="absolute top-0 left-0 grid h-4 -translate-x-1/2 place-items-center bg-background @min-[40rem]:left-1/2 @min-[40rem]:h-auto @min-[40rem]:-translate-y-1/2 @min-[40rem]:px-1">
									{way === 'broken' ? (
										<>
											<XCircleIcon size={16} aria-hidden="true" className="text-danger" />
											<span className="sr-only">{brokenHere}</span>
										</>
									) : (
										<span aria-busy="true">
											<DotMatrixLoader />
										</span>
									)}
								</span>
							)}
						</span>
					)}
					<Tile
						className={cn(
							'@max-[40rem]:row-span-2 @min-[40rem]:mb-2.5',
							way === 'unreachable' && 'text-muted'
						)}
					>
						{icon}
					</Tile>
					<span
						className={cn(
							'block font-medium [overflow-wrap:anywhere]',
							!note && '@max-[40rem]:row-span-2'
						)}
					>
						{title}
					</span>
					{note && (
						<span className="block text-sm text-muted [overflow-wrap:anywhere]">{note}</span>
					)}
				</li>
			))}
		</ol>
	);
}
