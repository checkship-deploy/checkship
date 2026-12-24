import { CheckIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

type CardsProps<Value extends string> = {
	name: string;
	label: string;
	value: Value;
	onChange: (value: Value) => void;
	options: {
		value: Value;
		icon: ReactNode;
		title: string;
		description?: string;
		isDisabled?: boolean;
	}[];
	/** Small ones with only a mark and a name. */
	isCentered?: boolean;
	className?: string;
};

/** One of a few options, with a picture of each. Real radio buttons, so arrow keys work. */
export function Cards<Value extends string>({
	name,
	label,
	value,
	onChange,
	options,
	isCentered = false,
	className = 'sm:grid-cols-2'
}: CardsProps<Value>) {
	return (
		<div role="radiogroup" aria-label={label} className={cn('grid gap-3', className)}>
			{options.map((option) => (
				<label
					key={option.value}
					className={cn(
						'group relative grid content-start gap-0.5 rounded-md border border-line px-4 py-3.5 transition-colors',
						'has-checked:border-control has-checked:bg-selected',
						'outline-offset-2 outline-control has-focus-visible:outline-2',
						isCentered && 'justify-items-center py-4 text-center',
						option.isDisabled ? 'text-muted' : 'not-has-checked:hover:bg-subtle'
					)}
				>
					<input
						type="radio"
						name={name}
						value={option.value}
						checked={value === option.value}
						disabled={option.isDisabled}
						onChange={() => onChange(option.value)}
						className="absolute inset-0 appearance-none outline-none"
					/>
					<span className="flex h-7 text-muted group-has-checked:text-foreground">
						{option.icon}
					</span>
					<span className={cn('font-medium group-has-checked:font-semibold', isCentered && 'mt-1')}>
						{option.title}
					</span>
					{option.description && (
						<span className="text-sm text-muted group-has-checked:text-foreground">
							{option.description}
						</span>
					)}
					<CheckIcon
						size={16}
						aria-hidden="true"
						className="invisible absolute top-3.5 right-3.5 group-has-checked:visible"
					/>
				</label>
			))}
		</div>
	);
}
