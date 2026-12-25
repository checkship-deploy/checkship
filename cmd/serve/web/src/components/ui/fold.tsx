import { CaretRightIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type FoldProps = {
	title: ReactNode;
	/** Beside the title, quieter. */
	note?: ReactNode;
	isOpen: boolean;
	onToggle: (isOpen: boolean) => void;
	children: ReactNode;
	className?: string;
};

/** A part of a page that stays closed until someone wants it. */
export const Fold = ({ title, note, isOpen, onToggle, children, className }: FoldProps) => (
	<details
		open={isOpen}
		onToggle={(event) => event.currentTarget.open !== isOpen && onToggle(!isOpen)}
		className={className}
	>
		<summary className="flex min-h-11 list-none items-center gap-2 rounded-md font-medium [&::-webkit-details-marker]:hidden">
			<CaretRightIcon
				size={16}
				aria-hidden="true"
				className={cn('shrink-0 text-muted transition-transform', isOpen && 'rotate-90')}
			/>
			{title}
			{note && <span className="font-normal text-muted">{note}</span>}
		</summary>
		{isOpen && <div className="grid gap-5 pt-3">{children}</div>}
	</details>
);
