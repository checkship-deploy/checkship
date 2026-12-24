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

/**
 * The way from one thing to the next. The icon, its text and the line share one axis: from left
 * to right, or down where there is no room.
 */
export function Path({ label, steps }: { label: string; steps: Step[] }) {
	const { brokenHere } = useTexts().common;
	return (
		<ol
			aria-label={label}
			className="grid gap-7 @min-[40rem]:auto-cols-fr @min-[40rem]:grid-flow-col @min-[40rem]:gap-0"
		>
			{steps.map(({ icon, title, note, way }, index) => (
				<li
					key={index}
					className={cn(
						'relative grid min-h-11 grid-cols-[2.75rem_minmax(0,1fr)] content-center items-center gap-x-4',
						'@min-[40rem]:flex @min-[40rem]:flex-col @min-[40rem]:justify-start @min-[40rem]:px-0.5 @min-[40rem]:text-center'
					)}
				>
					{index > 0 && (
						<span
							className={cn(
								'absolute border-muted',
								'bottom-[calc(100%+0.25rem)] left-[calc(1.375rem-1px)] h-5 border-l-2',
								'@min-[40rem]:top-[calc(1.375rem-1px)] @min-[40rem]:right-[calc(50%+1.875rem)] @min-[40rem]:bottom-auto @min-[40rem]:left-auto @min-[40rem]:h-0 @min-[40rem]:w-[calc(100%-3.75rem)] @min-[40rem]:border-t-2 @min-[40rem]:border-l-0',
								way && 'border-dashed border-control',
								way === 'broken' && 'border-danger'
							)}
						>
							{(way === 'broken' || way === 'busy') && (
								<span className="absolute top-1/2 -left-px grid h-6 -translate-1/2 place-items-center bg-background @min-[40rem]:-top-px @min-[40rem]:left-1/2 @min-[40rem]:px-2">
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
					<span
						className={cn(
							'grid size-11 shrink-0 place-items-center rounded-md border border-control',
							'@max-[40rem]:row-span-2 @min-[40rem]:mb-3',
							way === 'unreachable' && 'border-dashed text-muted',
							way === 'broken' && 'border-danger'
						)}
					>
						{icon}
					</span>
					<span
						className={cn(
							'block max-w-full font-medium [overflow-wrap:anywhere]',
							!note && '@max-[40rem]:row-span-2'
						)}
					>
						{title}
					</span>
					{note && (
						<span className="block max-w-full text-sm text-muted [overflow-wrap:anywhere] @min-[40rem]:px-2">
							{note}
						</span>
					)}
				</li>
			))}
		</ol>
	);
}
