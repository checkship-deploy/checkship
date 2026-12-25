import { XCircleIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useTexts } from '@/lib/texts';
import { DotMatrixLoader } from './dot-matrix-loader';

export type Step = {
	icon: ReactNode;
	title: ReactNode;
	note?: ReactNode;
	/** It stops here, it is being done, or it is still to come. Without one it was reached. */
	way?: 'broken' | 'busy' | 'unreachable';
};

/** The line to the next step says how far things came. */
const LINES = {
	reached: 'bg-brand',
	unreachable: 'bg-line',
	busy: 'bg-brand',
	broken: 'bg-danger'
};

/** The way from one thing to the next: one line with a dot for each step, from left to right, or
 * down where there is no room. */
export function Path({ label, steps }: { label: string; steps: Step[] }) {
	const { brokenHere } = useTexts().common;
	return (
		<ol aria-label={label} className="grid @min-[40rem]:auto-cols-fr @min-[40rem]:grid-flow-col">
			{steps.map(({ icon, title, note, way }, index) => {
				const next = steps[index + 1];
				const line = next && (way === 'unreachable' || way === 'broken' ? 'unreachable' : next.way);
				return (
					<li
						key={index}
						className={cn(
							'relative grid grid-cols-[1.25rem_1.75rem_minmax(0,1fr)] content-start gap-x-3 not-last:pb-6',
							'@min-[40rem]:flex @min-[40rem]:flex-col @min-[40rem]:items-center @min-[40rem]:px-1 @min-[40rem]:pb-0 @min-[40rem]:text-center'
						)}
					>
						{next && (
							<span
								aria-hidden="true"
								className={cn(
									'absolute top-3.5 left-[calc(0.625rem-1px)] h-full w-0.5',
									'@min-[40rem]:top-[calc(2.75rem-1px)] @min-[40rem]:left-1/2 @min-[40rem]:h-0.5 @min-[40rem]:w-full',
									LINES[line ?? 'reached']
								)}
							/>
						)}
						<span
							className={cn(
								'col-start-2 row-span-2 grid size-7 place-items-center [&>svg]:size-7',
								way === 'unreachable' && 'text-muted',
								way === 'busy' && 'text-brand',
								way === 'broken' && 'text-danger'
							)}
						>
							{icon}
						</span>
						<span className="relative z-1 col-start-1 row-start-1 grid h-7 place-items-center @min-[40rem]:h-8">
							{way === 'broken' ? (
								<span className="bg-background py-0.5 @min-[40rem]:px-1 @min-[40rem]:py-0">
									<XCircleIcon size={20} aria-hidden="true" className="text-danger" />
									<span className="sr-only">{brokenHere}</span>
								</span>
							) : way === 'busy' ? (
								<span
									aria-busy="true"
									className="bg-background py-1 text-brand @min-[40rem]:px-1.5 @min-[40rem]:py-0"
								>
									<DotMatrixLoader />
								</span>
							) : (
								<i
									className={cn(
										'size-3 rounded-md bg-background ring-4 ring-background',
										way ? 'border-2 border-control' : 'border-6 border-brand'
									)}
								/>
							)}
						</span>
						<span
							className={cn(
								'col-start-3 row-start-1 block max-w-full pt-1 [overflow-wrap:anywhere] @min-[40rem]:pt-1.5',
								way === 'unreachable' ? 'text-muted' : 'font-medium'
							)}
						>
							{title}
						</span>
						{note && (
							<span className="col-start-3 row-start-2 block max-w-full text-sm text-muted [overflow-wrap:anywhere] @min-[40rem]:px-1">
								{note}
							</span>
						)}
					</li>
				);
			})}
		</ol>
	);
}
