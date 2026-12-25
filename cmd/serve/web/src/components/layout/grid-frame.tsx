import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Cross } from './cross';

type GridFrameProps = {
	above?: ReactNode;
	children: ReactNode;
	below?: ReactNode;
	className?: string;
};

/**
 * Two vertical and two horizontal lines that run to the edges of the area. The content sits
 * where they meet. One per screen.
 */
export function GridFrame({ above, children, below, className }: GridFrameProps) {
	return (
		<div
			className={cn(
				'grid grid-cols-[minmax(1rem,1fr)_minmax(0,28rem)_minmax(1rem,1fr)] grid-rows-[1fr_auto_1fr]',
				className
			)}
		>
			<div aria-hidden="true" className="col-start-2 row-span-3 row-start-1 border-x border-line" />
			<div className="col-start-2 row-start-1 self-end px-5 pt-10 pb-6 sm:px-8">{above}</div>
			<div className="col-span-3 col-start-1 row-start-2 grid grid-cols-subgrid border-y border-line">
				<div className="relative col-start-2 px-5 py-6 sm:px-8">
					<Cross className="-top-[7px] -left-[6px]" />
					<Cross className="-top-[7px] -right-[6px]" />
					<Cross className="-bottom-[7px] -left-[6px]" />
					<Cross className="-right-[6px] -bottom-[7px]" />
					{children}
				</div>
			</div>
			<div className="col-start-2 row-start-3 px-5 pt-6 pb-10 sm:px-8">{below}</div>
		</div>
	);
}
