import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { buttonStyles, type ButtonStyleProps } from './button-styles';
import { DotMatrixLoader } from './dot-matrix-loader';

type ButtonProps = Omit<ComponentProps<'button'>, 'disabled'> &
	ButtonStyleProps & {
		icon?: ReactNode;
		isLoading?: boolean;
		/** Something has to be done first. It keeps its focus, and does nothing. */
		isDisabled?: boolean;
		loadingLabel?: string;
	};

export function Button({
	variant,
	size,
	className,
	icon,
	isLoading = false,
	isDisabled = false,
	loadingLabel,
	onClick,
	children,
	...props
}: ButtonProps) {
	const layer = 'col-start-1 row-start-1 flex items-center justify-center gap-2.5';
	return (
		<button
			type="button"
			{...props}
			// Not `disabled`: that would drop keyboard focus while the person waits.
			aria-disabled={isLoading || isDisabled}
			aria-busy={isLoading}
			onClick={(event) => {
				if (isLoading || isDisabled) event.preventDefault();
				else onClick?.(event);
			}}
			className={buttonStyles({
				variant,
				size,
				className: cn(isDisabled && 'text-muted hover:bg-subtle', className)
			})}
		>
			{/* Both labels share one grid cell, so the button is as wide as the longer one and never moves. */}
			<span className="grid" aria-live="polite">
				<span className={cn(layer, isLoading && 'invisible')}>
					{icon}
					{children}
				</span>
				{loadingLabel && (
					<span className={cn(layer, !isLoading && 'invisible')}>
						<DotMatrixLoader />
						{loadingLabel}
					</span>
				)}
			</span>
		</button>
	);
}
